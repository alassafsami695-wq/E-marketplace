<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ReturnRequest extends Model
{
    public const STATUS_LABELS = [
        'requested' => 'بانتظار موافقة الوكالة',
        'approved' => 'تمت الموافقة',
        'rejected' => 'مرفوض',
        'received' => 'تم استلام القطعة',
        'completed' => 'تم الاستبدال / الإرجاع',
        'cancelled' => 'ملغي',
    ];

    public const TYPE_LABELS = [
        'exchange' => 'استبدال مقاس',
        'return' => 'إرجاع',
    ];

    public const ACTIVE_STATUSES = ['requested', 'approved', 'received'];

    public const REASON_CODES = [
        'size_fit' => 'المقاس غير مناسب',
        'damaged' => 'تالفة أو معيبة',
        'wrong_item' => 'قطعة غير مطابقة',
        'changed_mind' => 'تغيير الرأي',
        'other' => 'سبب آخر',
    ];

    protected $fillable = [
        'reference', 'order_id', 'order_item_id', 'user_id', 'store_id', 'type',
        'reason', 'reason_code', 'requested_size', 'status', 'agency_note', 'admin_note', 'timeline',
    ];

    protected function casts(): array
    {
        return [
            'timeline' => 'array',
        ];
    }

    public function order()
    {
        return $this->belongsTo(Order::class);
    }

    public function item()
    {
        return $this->belongsTo(OrderItem::class, 'order_item_id');
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function store()
    {
        return $this->belongsTo(Store::class);
    }

    public function statusLabel(): string
    {
        return self::STATUS_LABELS[$this->status] ?? $this->status;
    }

    public function typeLabel(): string
    {
        return self::TYPE_LABELS[$this->type] ?? $this->type;
    }
}
