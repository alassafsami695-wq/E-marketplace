<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ProductVariant extends Model
{
    use HasFactory;

    protected $fillable = [
        'product_id', 'size', 'color', 'color_hex', 'sku', 'price_override',
        'stock_quantity', 'is_available',
    ];

    protected function casts(): array
    {
        return [
            'price_override' => 'decimal:2',
            'stock_quantity' => 'integer',
            'is_available' => 'boolean',
        ];
    }

    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    public function effectivePrice(): float
    {
        return $this->price_override !== null ? (float) $this->price_override : (float) $this->product->price;
    }

    /**
     * قابل للشراء فعلياً: مفعّل من الوكالة + الكمية أكبر من صفر.
     */
    public function isPurchasable(): bool
    {
        return $this->is_available && $this->stock_quantity > 0;
    }

    public function isPaused(): bool
    {
        return ! $this->is_available;
    }

    public function isOutOfStock(): bool
    {
        return $this->is_available && $this->stock_quantity <= 0;
    }
}
