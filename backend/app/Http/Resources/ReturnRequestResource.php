<?php

namespace App\Http\Resources;

use App\Models\ReturnRequest;
use App\Support\Media;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReturnRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'order_id' => $this->order_id,
            'order_number' => $this->whenLoaded('order', fn () => $this->order?->order_number),
            'customer_order_number' => $this->whenLoaded('order', fn () => $this->order?->relationLoaded('parent')
                ? ($this->order->parent?->order_number ?? $this->order->order_number)
                : $this->order?->order_number),
            'order_item_id' => $this->order_item_id,
            'item' => $this->whenLoaded('item', fn () => $this->item ? [
                'id' => $this->item->id,
                'product_name' => $this->item->product_name,
                'brand_name' => $this->item->brand_name,
                'size' => $this->item->size,
                'color' => $this->item->color,
                'image' => Media::url($this->item->image),
                'unit_price' => (float) $this->item->unit_price,
                'quantity' => $this->item->quantity,
            ] : null),
            'user' => $this->whenLoaded('user', fn () => $this->user ? ['id' => $this->user->id, 'name' => $this->user->name, 'phone' => $this->user->phone] : null),
            'store' => $this->whenLoaded('store', fn () => $this->store ? ['id' => $this->store->id, 'name' => $this->store->name] : null),
            'type' => $this->type,
            'type_label' => $this->typeLabel(),
            'reason_code' => $this->reason_code,
            'reason_label' => ReturnRequest::REASON_CODES[$this->reason_code] ?? null,
            'inspection_status' => $this->inspection_status,
            'refund_amount' => (float) $this->refund_amount,
            'reason' => $this->reason,
            'requested_size' => $this->requested_size,
            'status' => $this->status,
            'status_label' => $this->statusLabel(),
            'agency_note' => $this->agency_note,
            'admin_note' => $this->admin_note,
            'timeline' => $this->timeline ?? [],
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
