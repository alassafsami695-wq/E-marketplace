<?php

namespace App\Http\Resources;

use App\Support\Media;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $user = $request->user();
        $showFinancials = $user && ($user->isAdmin() || ($user->isAgency() && $user->store && $user->store->id === $this->store_id));

        return [
            'id' => $this->id,
            'order_id' => $this->order_id,
            'product_id' => $this->product_id,
            'variant_id' => $this->variant_id,
            'store_id' => $this->store_id,
            'product_name' => $this->product_name,
            'product_slug' => $this->product_slug,
            'brand_name' => $this->brand_name,
            'size' => $this->size,
            'color' => $this->color,
            'image' => Media::url($this->image),
            'unit_price' => (float) $this->unit_price,
            'quantity' => $this->quantity,
            'line_total' => (float) $this->line_total,
            'status' => $this->status,
            'status_label' => match ($this->status) {
                'pending' => 'قيد التأكيد من الوكالة',
                'confirmed' => 'مؤكدة',
                'rejected' => 'غير متوفرة',
                'cancelled' => 'ملغاة',
                default => $this->status,
            },
            'rejection_reason' => $this->rejection_reason,
            'has_return_request' => $this->whenLoaded('returnRequests', fn () => $this->returnRequests->whereNotIn('status', ['rejected', 'cancelled'])->isNotEmpty()),
            'commission_rate' => $this->when($showFinancials, fn () => (float) $this->commission_rate),
            'commission_amount' => $this->when($showFinancials, fn () => (float) $this->commission_amount),
            'agency_earning' => $this->when($showFinancials, fn () => (float) $this->agency_earning),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
