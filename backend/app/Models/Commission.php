<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Commission extends Model
{
    public const STATUS_PENDING = 'pending';

    public const STATUS_CONFIRMED = 'confirmed';

    public const STATUS_SETTLED = 'settled';

    public const STATUS_CANCELLED = 'cancelled';

    public const STATUS_LABELS = [
        self::STATUS_PENDING => 'معلقة (التسليم أو الفحص)',
        self::STATUS_CONFIRMED => 'مستحقة (جاهزة للتسوية)',
        self::STATUS_SETTLED => 'تمت تسويتها',
        self::STATUS_CANCELLED => 'ملغاة',
    ];

    protected $fillable = [
        'order_id', 'store_id', 'payment_id', 'base_amount', 'rate',
        'amount', 'agency_amount', 'status',
    ];

    protected function casts(): array
    {
        return [
            'base_amount' => 'decimal:2',
            'rate' => 'decimal:2',
            'amount' => 'decimal:2',
            'agency_amount' => 'decimal:2',
        ];
    }

    public function scopePayable(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_CONFIRMED)->whereDoesntHave(
            'order.returnRequests',
            fn ($returns) => $returns->whereIn('status', ReturnRequest::ACTIVE_STATUSES)
        );
    }

    public function order()
    {
        return $this->belongsTo(Order::class);
    }

    public function store()
    {
        return $this->belongsTo(Store::class);
    }

    public function payment()
    {
        return $this->belongsTo(Payment::class);
    }

    public function statusLabel(): string
    {
        return self::STATUS_LABELS[$this->status] ?? $this->status;
    }
}
