<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class VariantResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $paused = ! $this->is_available;
        $out = $this->is_available && $this->stock_quantity <= 0;

        return [
            'id' => $this->id,
            'product_id' => $this->product_id,
            'size' => $this->size,
            'color' => $this->color,
            'color_hex' => $this->color_hex,
            'sku' => $this->sku,
            'price_override' => $this->price_override !== null ? (float) $this->price_override : null,
            'price' => $this->price_override !== null ? (float) $this->price_override : ($this->relationLoaded('product') && $this->product ? (float) $this->product->price : null),
            'stock_quantity' => $this->stock_quantity,
            'is_available' => $this->is_available,
            'is_paused' => $paused,
            'is_purchasable' => $this->is_available && $this->stock_quantity > 0,
            'status_label' => $paused ? 'موقوف مؤقتاً' : ($out ? 'نفدت الكمية' : 'متوفر'),
        ];
    }
}
