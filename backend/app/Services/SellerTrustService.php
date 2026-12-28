<?php

namespace App\Services;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ReturnRequest;
use App\Models\Store;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class SellerTrustService
{
    public function metrics(Store $store): array
    {
        return Cache::remember("seller-trust:{$store->id}", now()->addMinutes(15), function () use ($store) {
            $since = now()->subDays(90);
            $orders = Order::where('store_id', $store->id)->where('created_at', '>=', $since);
            $shipping = (clone $orders)->whereNotNull('confirmed_at')->where(function ($query) {
                $query->whereNotNull('shipped_at')->orWhere(function ($query) {
                    $query->where('confirmed_at', '<=', now()->subDays(3))->where('status', '!=', Order::STATUS_CANCELLED);
                });
            })->get(['confirmed_at', 'shipped_at']);
            $responses = (clone $orders)->select(['orders.id', 'orders.created_at', 'orders.placed_at'])
                ->selectSub(DB::table('order_status_histories')->selectRaw('MIN(created_at)')
                    ->whereColumn('order_id', 'orders.id')->where('changed_by', $store->user_id)
                    ->whereIn('status', [Order::STATUS_PENDING_CONFIRMATION, Order::STATUS_CONFIRMED, Order::STATUS_CANCELLED]), 'seller_response_at')
                ->withCasts(['seller_response_at' => 'datetime'])->get()->whereNotNull('seller_response_at');
            $responseHours = $responses->avg(fn ($order) => max(0, ($order->seller_response_at->timestamp - ($order->placed_at ?? $order->created_at)->timestamp) / 3600));
            $delivered = OrderItem::where('store_id', $store->id)->where('status', 'confirmed')
                ->whereHas('order', fn ($query) => $query->where('status', Order::STATUS_DELIVERED)->where('delivered_at', '>=', $since));
            $deliveredCount = (clone $delivered)->count();
            $returned = ReturnRequest::where('type', 'return')->where('status', 'completed')
                ->whereIn('order_item_id', $delivered->select('id'))->distinct()->count('order_item_id');
            $onTime = $shipping->isEmpty() ? null : round(100 * $shipping->filter(
                fn ($order) => $order->shipped_at?->lte($order->confirmed_at->copy()->addDays(3))
            )->count() / $shipping->count(), 1);
            $returnRate = $deliveredCount === 0 ? null : round(100 * $returned / $deliveredCount, 1);

            return [
                'on_time_shipping_rate' => $onTime,
                'response_hours' => $responseHours === null ? null : round($responseHours, 1),
                'return_rate' => $returnRate,
                'badges' => array_values(array_filter([
                    $shipping->count() >= 5 && $onTime >= 95 ? 'شحن في الموعد' : null,
                    $responses->count() >= 5 && $responseHours <= 24 ? 'استجابة سريعة' : null,
                    $deliveredCount >= 5 && $returnRate <= 5 ? 'معدل إرجاع منخفض' : null,
                ])),
            ];
        });
    }
}
