<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PaymentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'store_id' => $this->store_id,
            'store' => $this->whenLoaded('store', fn () => $this->store ? ['id' => $this->store->id, 'name' => $this->store->name] : null),
            'amount' => (float) $this->amount,
            'commissions_count' => $this->commissions_count,
            'period_from' => $this->period_from?->toDateString(),
            'period_to' => $this->period_to?->toDateString(),
            'method' => $this->method,
            'method_label' => match ($this->method) {
                'bank_transfer' => 'تحويل بنكي',
                'wallet' => 'محفظة إلكترونية',
                'cash' => 'نقداً',
                default => $this->method,
            },
            'status' => $this->status,
            'notes' => $this->notes,
            'paid_at' => $this->paid_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'commissions' => CommissionResource::collection($this->whenLoaded('commissions')),
        ];
    }
}
