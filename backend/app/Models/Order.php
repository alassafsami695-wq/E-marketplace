<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Order extends Model
{
    use HasFactory;

    public const STATUS_PENDING_CONFIRMATION = 'pending_confirmation';

    public const STATUS_CONFIRMED = 'confirmed';

    public const STATUS_PREPARING = 'preparing';

    public const STATUS_AT_SORTING = 'at_sorting';

    public const STATUS_SHIPPED = 'shipped';

    public const STATUS_DELIVERED = 'delivered';

    public const STATUS_CANCELLED = 'cancelled';

    /** ترتيب مراحل الطلب للعرض المرئي */
    public const PROGRESS_STEPS = [
        self::STATUS_PENDING_CONFIRMATION,
        self::STATUS_CONFIRMED,
        self::STATUS_PREPARING,
        self::STATUS_AT_SORTING,
        self::STATUS_SHIPPED,
        self::STATUS_DELIVERED,
    ];

    public const STATUS_LABELS = [
        self::STATUS_PENDING_CONFIRMATION => 'قيد التأكيد من الوكالة',
        self::STATUS_CONFIRMED => 'تم تأكيد التوفر',
        self::STATUS_PREPARING => 'قيد التجهيز',
        self::STATUS_AT_SORTING => 'في نقطة الفرز',
        self::STATUS_SHIPPED => 'تم الشحن',
        self::STATUS_DELIVERED => 'تم التسليم',
        self::STATUS_CANCELLED => 'ملغي',
    ];

    public const PAYMENT_METHOD_LABELS = [
        'cod' => 'الدفع عند الاستلام',
        'card' => 'بطاقة مدى / فيزا',
    ];

    public const PAYMENT_STATUS_LABELS = [
        'unpaid' => 'غير مدفوع',
        'paid' => 'مدفوع',
        'refunded' => 'مسترد',
    ];

    protected $fillable = [
        'order_number', 'user_id', 'parent_id', 'store_id', 'is_master', 'status',
        'payment_method', 'payment_status', 'items_subtotal', 'discount_total',
        'shipping_total', 'total', 'commission_total', 'currency', 'coupon_id',
        'coupon_code', 'shipping_name', 'shipping_phone', 'shipping_city',
        'shipping_district', 'shipping_address', 'notes', 'placed_at',
        'confirmed_at', 'shipped_at', 'delivered_at', 'cancelled_at', 'cancel_reason',
    ];

    protected function casts(): array
    {
        return [
            'inspection_ends_at' => 'datetime',
            'buyer_accepted_at' => 'datetime',
            'wallet_paid' => 'decimal:2',
            'is_master' => 'boolean',
            'items_subtotal' => 'decimal:2',
            'discount_total' => 'decimal:2',
            'shipping_total' => 'decimal:2',
            'total' => 'decimal:2',
            'commission_total' => 'decimal:2',
            'placed_at' => 'datetime',
            'confirmed_at' => 'datetime',
            'shipped_at' => 'datetime',
            'delivered_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function store()
    {
        return $this->belongsTo(Store::class);
    }

    public function parent()
    {
        return $this->belongsTo(Order::class, 'parent_id');
    }

    public function children()
    {
        return $this->hasMany(Order::class, 'parent_id');
    }

    public function items()
    {
        return $this->hasMany(OrderItem::class);
    }

    public function histories()
    {
        return $this->hasMany(OrderStatusHistory::class)->orderBy('created_at')->orderBy('id');
    }

    public function commission()
    {
        return $this->hasOne(Commission::class);
    }

    public function returnRequests()
    {
        return $this->hasMany(ReturnRequest::class);
    }

    public function coupon()
    {
        return $this->belongsTo(Coupon::class);
    }

    public function statusLabel(): string
    {
        return self::STATUS_LABELS[$this->status] ?? $this->status;
    }

    public function dispute()
    {
        return $this->hasOne(OrderDispute::class);
    }

    public function paymentMethodLabel(): string
    {
        return self::PAYMENT_METHOD_LABELS[$this->payment_method] ?? $this->payment_method;
    }

    public function paymentStatusLabel(): string
    {
        return self::PAYMENT_STATUS_LABELS[$this->payment_status] ?? $this->payment_status;
    }

    /** هل الطلب متعدد الوكالات (مقسّم)؟ */
    public function isSplit(): bool
    {
        return $this->is_master && $this->children()->exists();
    }

    public static function progressIndex(string $status): int
    {
        $i = array_search($status, self::PROGRESS_STEPS, true);

        return $i === false ? -1 : $i;
    }
}
