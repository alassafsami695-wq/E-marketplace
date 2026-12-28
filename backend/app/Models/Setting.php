<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class Setting extends Model
{
    protected $primaryKey = 'key';
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = ['key', 'value'];

    public const DEFAULTS = [
        'platform_name' => 'وساطة الأزياء',
        'shipping_fee' => '750',
        'free_shipping_threshold' => '15000',
        'default_commission_rate' => '10',
        'support_phone' => '0112223344',
        'support_whatsapp' => '963900000000',
        'shipping_zones' => '[{"name":"دمشق داخل المدينة","fee":750},{"name":"ريف دمشق","fee":1500},{"name":"محافظات أخرى","fee":2500}]',
        'size_exchange_policy' => 'يمكنك طلب استبدال المقاس خلال 3 أيام من تاريخ الاستلام بشرط بقاء القطعة بحالتها الأصلية مع البطاقات. بعد تأكيد الوكالة توفر المقاس الجديد، يتم تجميع القطعة المستبدلة مع الجديدة في طرد واحد دون أي خسارة مالية على الزبون.',
    ];

    public static function get(string $key, mixed $default = null): mixed
    {
        $settings = Cache::remember('settings.all', 300, function () {
            return static::query()->pluck('value', 'key')->all();
        });

        if (array_key_exists($key, $settings) && $settings[$key] !== null) {
            return $settings[$key];
        }
        return $default ?? (self::DEFAULTS[$key] ?? null);
    }

    public static function set(string $key, mixed $value): void
    {
        static::updateOrCreate(['key' => $key], ['value' => is_null($value) ? null : (string) $value]);
        Cache::forget('settings.all');
    }

    public static function publicSettings(): array
    {
        $zonesRaw = self::get('shipping_zones');
        $zones = [];
        if (is_string($zonesRaw) && $zonesRaw !== '') {
            $decoded = json_decode($zonesRaw, true);
            if (is_array($decoded)) $zones = array_values($decoded);
        }

        return [
            'platform_name' => self::get('platform_name'),
            'shipping_fee' => (float) self::get('shipping_fee'),
            'free_shipping_threshold' => (float) self::get('free_shipping_threshold'),
            'default_commission_rate' => (float) self::get('default_commission_rate'),
            'support_phone' => self::get('support_phone'),
            'support_whatsapp' => self::get('support_whatsapp'),
            'shipping_zones' => $zones,
            'size_exchange_policy' => self::get('size_exchange_policy'),
        ];
    }
}
