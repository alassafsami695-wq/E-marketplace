<?php

namespace App\Http\Resources;

use App\Support\Media;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $variants = $this->relationLoaded('variants') ? $this->variants : collect();
        $purchasable = $variants->filter(fn ($v) => $v->isPurchasable());
        $minPrice = $variants->isNotEmpty()
            ? (float) $variants->min(fn ($v) => $v->effectivePrice())
            : (float) $this->price;

        $colors = $purchasable->unique(fn ($v) => $v->color)->values()->map(fn ($v) => [
            'name' => $v->color,
            'hex' => $v->color_hex,
        ]);
        $sizes = $variants->pluck('size')->unique()->values();

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'price' => (float) $this->price,
            'compare_at_price' => $this->compare_at_price !== null ? (float) $this->compare_at_price : null,
            'min_price' => $minPrice,
            'images' => Media::urls($this->images),
            'is_featured' => $this->is_featured,
            'is_active' => $this->is_active,
            'approval_status' => $this->approval_status,
            'rejection_reason' => $this->rejection_reason,
            'views_count' => $this->views_count,
            'in_stock' => $purchasable->isNotEmpty(),
            'available_colors' => $colors,
            'available_sizes' => $sizes,
            'brand' => $this->whenLoaded('brand', fn () => $this->brand ? [
                'id' => $this->brand->id, 'name' => $this->brand->name, 'slug' => $this->brand->slug,
            ] : null),
            'category' => $this->whenLoaded('category', fn () => $this->category ? [
                'id' => $this->category->id, 'name' => $this->category->name, 'slug' => $this->category->slug,
            ] : null),
            'store' => $this->whenLoaded('store', fn () => $this->store ? [
                'id' => $this->store->id, 'name' => $this->store->name, 'slug' => $this->store->slug,
                'logo' => Media::url($this->store->logo), 'city' => $this->store->city,
            ] : null),
            'variants' => VariantResource::collection($this->whenLoaded('variants')),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
