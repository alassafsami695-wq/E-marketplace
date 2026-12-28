<?php

namespace App\Http\Controllers\Agency;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Commission;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\ReturnRequest;
use Illuminate\Http\Request;

class AgencyDashboardController extends Controller
{
    public function index(Request $request)
    {
        $store = $this->agencyStore($request);
        $orders = Order::where('store_id', $store->id);

        $stats = [
            'products_total' => Product::where('store_id', $store->id)->count(),
            'products_approved' => Product::where('store_id', $store->id)->where('approval_status', 'approved')->where('is_active', true)->count(),
            'products_pending' => Product::where('store_id', $store->id)->where('approval_status', 'pending')->count(),
            'products_rejected' => Product::where('store_id', $store->id)->where('approval_status', 'rejected')->count(),
            'orders_pending_confirmation' => (clone $orders)->where('status', Order::STATUS_PENDING_CONFIRMATION)->count(),
            'orders_in_progress' => (clone $orders)->whereIn('status', ['confirmed', 'preparing', 'at_sorting', 'shipped'])->count(),
            'orders_delivered' => (clone $orders)->where('status', Order::STATUS_DELIVERED)->count(),
            'orders_cancelled' => (clone $orders)->where('status', Order::STATUS_CANCELLED)->count(),
            'sales_total' => round((float) (clone $orders)->where('status', '!=', Order::STATUS_CANCELLED)->sum('total'), 2),
            'items_sold' => (int) \App\Models\OrderItem::where('store_id', $store->id)->whereIn('status', ['pending', 'confirmed'])->whereHas('order', fn ($q) => $q->where('status', '!=', Order::STATUS_CANCELLED))->sum('quantity'),
            'commissions_pending' => round((float) Commission::where('store_id', $store->id)->where('status', Commission::STATUS_PENDING)->sum('agency_amount'), 2),
            'commissions_available' => round((float) Commission::where('store_id', $store->id)->where('status', Commission::STATUS_CONFIRMED)->sum('agency_amount'), 2),
            'commissions_settled' => round((float) Commission::where('store_id', $store->id)->where('status', Commission::STATUS_SETTLED)->sum('agency_amount'), 2),
            'payouts_total' => round((float) Payment::where('store_id', $store->id)->where('status', 'paid')->sum('amount'), 2),
            'returns_pending' => ReturnRequest::where('store_id', $store->id)->where('status', 'requested')->count(),
        ];

        $recentOrders = Order::where('store_id', $store->id)
            ->with(['items', 'user'])
            ->latest()->limit(6)->get();

        $lowStock = ProductVariant::whereHas('product', fn ($q) => $q->where('store_id', $store->id))
            ->with('product:id,name,slug,price')
            ->where(function ($q) {
                $q->where('stock_quantity', '<=', 1)->orWhere('is_available', false);
            })
            ->orderBy('stock_quantity')->limit(8)->get()
            ->map(fn ($v) => [
                'variant_id' => $v->id,
                'product_id' => $v->product_id,
                'product_name' => $v->product?->name,
                'size' => $v->size,
                'color' => $v->color,
                'stock_quantity' => $v->stock_quantity,
                'is_available' => $v->is_available,
                'status_label' => ! $v->is_available ? 'موقوف مؤقتاً' : 'نفدت الكمية',
            ]);

        // مبيعات آخر 7 أيام
        $start = now()->subDays(6)->startOfDay();
        $rows = Order::where('store_id', $store->id)
            ->where('status', '!=', Order::STATUS_CANCELLED)
            ->where('created_at', '>=', $start)
            ->selectRaw('DATE(created_at) as day, SUM(total) as sales, COUNT(*) as orders_count')
            ->groupBy('day')->get()->keyBy('day');

        $series = [];
        for ($i = 0; $i < 7; $i++) {
            $date = $start->copy()->addDays($i);
            $key = $date->format('Y-m-d');
            $series[] = [
                'date' => $key,
                'label' => $date->locale('ar')->translatedFormat('D d M'),
                'sales' => round((float) ($rows[$key]->sales ?? 0), 2),
                'orders_count' => (int) ($rows[$key]->orders_count ?? 0),
            ];
        }

        return $this->ok([
            'store' => new \App\Http\Resources\StoreResource($store),
            'stats' => $stats,
            'recent_orders' => OrderResource::collection($recentOrders),
            'low_stock' => $lowStock,
            'sales_series' => $series,
        ]);
    }
}
