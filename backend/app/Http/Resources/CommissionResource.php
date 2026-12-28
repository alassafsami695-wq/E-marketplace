<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CommissionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'order_id' => $this->order_id,
            'order_number' => $this->whenLoaded('order', fn () => $this->order?->order_number),
            'store_id' => $this->store_id,
            'store' => $this->whenLoaded('store', fn () => $this->store ? ['id' => $this->store->id, 'name' => $this->store->name] : null),
            'payment_id' => $this->payment_id,
            'payment_reference' => $this->whenLoaded('payment', fn () => $this->payment?->reference),
            'base_amount' => (float) $this->base_amount,
            'rate' => (float) $this->rate,
            'amount' => (float) $this->amount,
            'agency_amount' => (float) $this->agency_amount,
            'status' => $this->status,
            'status_label' => $this->statusLabel(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
