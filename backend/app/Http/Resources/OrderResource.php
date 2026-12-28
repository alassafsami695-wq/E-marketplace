<?php

namespace App\Http\Resources;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $user = $request->user();
        $showFinancials = $user && ($user->isAdmin() || ($user->isAgency() && $user->store && $user->store->id === $this->store_id));

        return [
            'id' => $this->id,
            'order_number' => $this->order_number,
            'parent_id' => $this->parent_id,
            'is_master' => (bool) $this->is_master,
            'is_split' => (bool) ($this->is_master && $this->relationLoaded('children') && $this->children->isNotEmpty()),
            'store_id' => $this->store_id,
            'status' => $this->status,
            'status_label' => $this->statusLabel(),
            'payment_method' => $this->payment_method,
            'payment_method_label' => (float) $this->wallet_paid > 0
                ? ((float) $this->wallet_paid >= (float) $this->total ? 'المحفظة' : 'المحفظة + '.$this->paymentMethodLabel())
                : $this->paymentMethodLabel(),
            'wallet_paid' => $this->when($user && ($user->id === $this->user_id || $user->isAdmin()), (float) $this->wallet_paid),
            'inspection_ends_at' => $this->inspection_ends_at?->toIso8601String(),
            'buyer_accepted_at' => $this->buyer_accepted_at?->toIso8601String(),
            'dispute' => $this->when($user && ($user->id === $this->user_id || $showFinancials) && $this->relationLoaded('dispute'), fn () => $this->dispute),
            'can_request_return' => $user && $user->id === $this->user_id && $this->status === Order::STATUS_DELIVERED
                && ($this->inspection_ends_at ?? $this->delivered_at?->copy()->addDays(3))?->gt(now())
                && (! $this->relationLoaded('dispute') || ! in_array($this->dispute?->status, ['open', 'refunded'], true)),
            'payment_status' => $this->payment_status,
            'payment_status_label' => $this->paymentStatusLabel(),
            'items_subtotal' => (float) $this->items_subtotal,
            'discount_total' => (float) $this->discount_total,
            'shipping_total' => (float) $this->shipping_total,
            'total' => (float) $this->total,
            'commission_total' => $this->when($showFinancials, fn () => (float) $this->commission_total),
            'currency' => $this->currency,
            'coupon_code' => $this->coupon_code,
            'shipping' => [
                'name' => $this->shipping_name,
                'phone' => $this->shipping_phone,
                'city' => $this->shipping_city,
                'district' => $this->shipping_district,
                'address' => $this->shipping_address,
            ],
            'notes' => $this->notes,
            'placed_at' => $this->placed_at?->toIso8601String(),
            'confirmed_at' => $this->confirmed_at?->toIso8601String(),
            'shipped_at' => $this->shipped_at?->toIso8601String(),
            'delivered_at' => $this->delivered_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'cancel_reason' => $this->cancel_reason,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'steps' => $this->buildSteps(),
            'can_cancel' => $user && $user->id === $this->user_id && $this->status === Order::STATUS_PENDING_CONFIRMATION,
            'store' => $this->whenLoaded('store', fn () => $this->store ? [
                'id' => $this->store->id, 'name' => $this->store->name, 'slug' => $this->store->slug,
                'city' => $this->store->city, 'phone' => $this->store->phone,
            ] : null),
            'user' => $this->whenLoaded('user', fn () => $this->user ? [
                'id' => $this->user->id, 'name' => $this->user->name, 'email' => $this->user->email, 'phone' => $this->user->phone,
            ] : null),
            'items' => OrderItemResource::collection($this->whenLoaded('items')),
            'children' => OrderResource::collection($this->whenLoaded('children')),
            'histories' => $this->whenLoaded('histories', fn () => $this->histories->map(fn ($h) => [
                'id' => $h->id,
                'status' => $h->status,
                'status_label' => Order::STATUS_LABELS[$h->status] ?? $h->status,
                'note' => $h->note,
                'created_at' => $h->created_at?->toIso8601String(),
                'changed_by' => $h->changed_by,
            ])),
            'commission' => $this->when($showFinancials && $this->relationLoaded('commission'), fn () => $this->commission ? new CommissionResource($this->commission) : null),
            'return_requests' => ReturnRequestResource::collection($this->whenLoaded('returnRequests')),
        ];
    }

    private function buildSteps(): array
    {
        $histories = $this->relationLoaded('histories') ? $this->histories : collect();
        $currentIdx = Order::progressIndex($this->status);
        $cancelled = $this->status === Order::STATUS_CANCELLED;

        $steps = [];
        foreach (Order::PROGRESS_STEPS as $i => $step) {
            $h = $histories->firstWhere('status', $step);
            $reached = $h !== null || (! $cancelled && $currentIdx >= $i);
            $steps[] = [
                'key' => $step,
                'label' => Order::STATUS_LABELS[$step],
                'reached' => $reached,
                'at' => $h?->created_at?->toIso8601String(),
            ];
        }

        return $steps;
    }
}
