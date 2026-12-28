<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    use HasFactory;

    protected $fillable = [
        'store_id', 'category_id', 'brand_id', 'name', 'slug', 'description',
        'price', 'compare_at_price', 'images', 'approval_status',
        'rejection_reason', 'is_active', 'is_featured', 'views_count',
    ];

    protected function casts(): array
    {
        return [
            'images' => 'array',
            'price' => 'decimal:2',
            'compare_at_price' => 'decimal:2',
            'is_active' => 'boolean',
            'is_featured' => 'boolean',
            'views_count' => 'integer',
        ];
    }

    public function store()
    {
        return $this->belongsTo(Store::class);
    }

    public function category()
    {
        return $this->belongsTo(Category::class);
    }

    public function brand()
    {
        return $this->belongsTo(Brand::class);
    }

    public function variants()
    {
        return $this->hasMany(ProductVariant::class);
    }

    public function favorites()
    {
        return $this->hasMany(Favorite::class);
    }

    public function orderItems()
    {
        return $this->hasMany(OrderItem::class);
    }

    /**
     * المنتجات الظاهرة للزبائن: معتمدة، نشطة، ووكالتها نشطة.
     */
    public function scopeVisible(Builder $query): Builder
    {
        return $query->where('approval_status', 'approved')
            ->where('is_active', true)
            ->whereHas('store', fn (Builder $q) => $q->where('status', Store::STATUS_ACTIVE));
    }

    public function scopeApproved(Builder $query): Builder
    {
        return $query->where('approval_status', 'approved');
    }

    /**
     * أقل سعر فعّال بين المتغيرات (أو السعر الأساسي).
     */
    public function effectiveMinPrice(): float
    {
        $prices = $this->variants->map(fn ($v) => $v->effectivePrice());
        $all = $prices->push((float) $this->price);
        return (float) $all->min();
    }

    public function inStock(): bool
    {
        return $this->variants->contains(fn ($v) => $v->isPurchasable());
    }
}
