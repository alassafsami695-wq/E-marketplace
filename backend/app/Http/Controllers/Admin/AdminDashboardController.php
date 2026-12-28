<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Http\Resources\ProductResource;
use App\Models\Commission;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\ReturnRequest;
use App\Models\Store;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminDashboardController extends Controller
{
    public function index(Request $request)
    {
        $now = now();
        $baseOrders = Order::whereNull('parent_id');

        $salesQuery = (clone $baseOrders)->where('status', '!=', Order::STATUS_CANCELLED);
        $deliveredQuery = (clone $baseOrders)->where('status', Order::STATUS_DELIVERED);

        $commissionConfirmed = (float) Commission::whereIn('status', [Commission::STATUS_CONFIRMED, Commission::STATUS_SETTLED])->sum('amount');
        $commissionPending = (float) Commission::where('status', Commission::STATUS_PENDING)->sum('amount');
        $shippingRevenue = (float) (clone $deliveredQuery)->sum('shipping_total');

        $cards = [
            'total_sales' => round((float) (clone $salesQuery)->sum('total'), 2),
            'month_sales' => round((float) (clone $salesQuery)->whereBetween('created_at', [$now->copy()->startOfMonth(), $now->copy()->endOfMonth()])->sum('total'), 2),
            'today_sales' => round((float) (clone $salesQuery)->whereDate('created_at', $now->toDateString())->sum('total'), 2),
            'orders_count' => (clone $salesQuery)->count(),
            'orders_today' => (clone $salesQuery)->whereDate('created_at', $now->toDateString())->count(),
            'orders_pending_confirmation' => (clone $baseOrders)->where('status', Order::STATUS_PENDING_CONFIRMATION)->count(),
            'orders_in_progress' => (clone $baseOrders)->whereIn('status', ['confirmed', 'preparing', 'at_sorting', 'shipped'])->count(),
            'customers_count' => User::where('role', User::ROLE_CUSTOMER)->count(),
            'agencies_count' => Store::count(),
            'agencies_active' => Store::where('status', Store::STATUS_ACTIVE)->count(),
            'products_active' => Product::where('approval_status', 'approved')->where('is_active', true)->count(),
            'products_pending' => Product::where('approval_status', 'pending')->count(),
            'returns_open' => ReturnRequest::whereIn('status', ['requested', 'approved', 'received'])->count(),
            'commission_confirmed' => round($commissionConfirmed, 2),
            'commission_pending' => round($commissionPending, 2),
            'shipping_revenue' => round($shippingRevenue, 2),
            'platform_profit' => round($commissionConfirmed + $shippingRevenue, 2),
            'agencies_payable' => round((float) Commission::where('status', Commission::STATUS_CONFIRMED)->sum('agency_amount'), 2),
            'agencies_paid' => round((float) Payment::where('status', 'paid')->sum('amount'), 2),
            'low_stock_variants' => ProductVariant::whereHas('product', fn ($q) => $q->where('approval_status', 'approved')->where('is_active', true))
                ->where(fn ($q) => $q->where('is_available', false)->orWhere('stock_quantity', '<=', 1))->count(),
        ];

        // الطلبات حسب الحالة (الطلبات الرئيسية/المفردة)
        $ordersByStatus = [];
        $statusCounts = (clone $baseOrders)->selectRaw('status, COUNT(*) as c')->groupBy('status')->pluck('c', 'status');
        foreach (Order::STATUS_LABELS as $key => $label) {
            $ordersByStatus[] = ['status' => $key, 'label' => $label, 'count' => (int) ($statusCounts[$key] ?? 0)];
        }

        // مبيعات آخر 14 يوم
        $start = $now->copy()->subDays(13)->startOfDay();
        $rows = (clone $salesQuery)->where('created_at', '>=', $start)
            ->selectRaw('DATE(created_at) as day, SUM(total) as sales, COUNT(*) as orders_count')
            ->groupBy('day')->get()->keyBy('day');
        $series = [];
        for ($i = 0; $i < 14; $i++) {
            $date = $start->copy()->addDays($i);
            $key = $date->format('Y-m-d');
            $series[] = [
                'date' => $key,
                'label' => $date->locale('ar')->translatedFormat('d M'),
                'sales' => round((float) ($rows[$key]->sales ?? 0), 2),
                'orders_count' => (int) ($rows[$key]->orders_count ?? 0),
            ];
        }

        // الأصناف الأكثر طلباً
        $topProducts = DB::table('order_items as oi')
            ->join('orders as o', 'o.id', '=', 'oi.order_id')
            ->where('o.status', '!=', Order::STATUS_CANCELLED)
            ->whereIn('oi.status', ['pending', 'confirmed'])
            ->groupBy('oi.product_name', 'oi.brand_name', 'oi.product_slug')
            ->selectRaw('oi.product_name, oi.brand_name, MAX(oi.product_slug) as product_slug, SUM(oi.quantity) as quantity, SUM(oi.line_total) as sales')
            ->orderByDesc('quantity')->limit(6)->get()
            ->map(fn ($r) => [
                'product_name' => $r->product_name,
                'brand_name' => $r->brand_name,
                'product_slug' => $r->product_slug,
                'quantity' => (int) $r->quantity,
                'sales' => round((float) $r->sales, 2),
            ]);

        // أفضل الوكالات
        $topAgencies = Store::withCount(['orders as active_orders_count' => fn ($q) => $q->where('status', '!=', Order::STATUS_CANCELLED)])
            ->withSum(['orders as active_orders_sum_total' => fn ($q) => $q->where('status', '!=', Order::STATUS_CANCELLED)], 'total')
            ->orderByDesc('active_orders_sum_total')
            ->limit(5)->get()->map(function ($store) {
                $commission = (float) Commission::where('store_id', $store->id)->where('status', '!=', Commission::STATUS_CANCELLED)->sum('amount');
                return [
                    'id' => $store->id,
                    'name' => $store->name,
                    'commission_rate' => (float) $store->commission_rate,
                    'orders_count' => (int) $store->active_orders_count,
                    'sales' => round((float) $store->active_orders_sum_total, 2),
                    'commission' => round($commission, 2),
                ];
            });

        $recentOrders = Order::whereNull('parent_id')->with(['store', 'user', 'children', 'items', 'histories'])->latest()->limit(8)->get();
        $pendingProducts = Product::with(['store', 'category', 'brand', 'variants'])->where('approval_status', 'pending')->latest()->limit(6)->get();

        return $this->ok([
            'cards' => $cards,
            'orders_by_status' => $ordersByStatus,
            'sales_series' => $series,
            'top_products' => $topProducts,
            'top_agencies' => $topAgencies,
            'recent_orders' => OrderResource::collection($recentOrders),
            'pending_products' => ProductResource::collection($pendingProducts),
        ]);
    }
}
