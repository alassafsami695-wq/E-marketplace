<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Commission;
use App\Models\Order;
use App\Models\Store;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class AdminReportController extends Controller
{
    public function sales(Request $request)
    {
        $to = $request->filled('to') ? Carbon::parse($request->input('to'))->endOfDay() : now()->endOfDay();
        $from = $request->filled('from') ? Carbon::parse($request->input('from'))->startOfDay() : $to->copy()->subDays(29)->startOfDay();
        if ($from->gt($to)) {
            [$from, $to] = [$to->copy()->startOfDay(), $from->copy()->endOfDay()];
        }

        $base = Order::whereNull('parent_id')->where('status', '!=', Order::STATUS_CANCELLED)
            ->whereBetween('created_at', [$from, $to]);

        $ordersCount = (clone $base)->count();
        $gross = (float) (clone $base)->sum('items_subtotal');
        $discounts = (float) (clone $base)->sum('discount_total');
        $shipping = (float) (clone $base)->sum('shipping_total');
        $totalSales = (float) (clone $base)->sum('total');

        // عناصر الطلبات (الطلبات الفرعية/المفردة فقط، دون تكرار الطلب الرئيسي)
        $itemsQuery = DB::table('order_items as oi')
            ->join('orders as o', 'o.id', '=', 'oi.order_id')
            ->whereNotNull('o.store_id')
            ->where('o.status', '!=', Order::STATUS_CANCELLED)
            ->whereIn('oi.status', ['pending', 'confirmed'])
            ->whereBetween('o.created_at', [$from, $to]);

        $itemsCount = (int) (clone $itemsQuery)->sum('oi.quantity');
        $itemsSales = (float) (clone $itemsQuery)->sum('oi.line_total');

        $commissionsQuery = Commission::where('status', '!=', Commission::STATUS_CANCELLED)
            ->whereHas('order', fn ($q) => $q->whereBetween('created_at', [$from, $to]));

        $commissionConfirmed = (float) (clone $commissionsQuery)->whereIn('status', [Commission::STATUS_CONFIRMED, Commission::STATUS_SETTLED])->sum('amount');
        $commissionPending = (float) (clone $commissionsQuery)->where('status', Commission::STATUS_PENDING)->sum('amount');
        $agencyDueConfirmed = (float) (clone $commissionsQuery)->where('status', Commission::STATUS_CONFIRMED)->sum('agency_amount');
        $agencySettled = (float) (clone $commissionsQuery)->where('status', Commission::STATUS_SETTLED)->sum('agency_amount');

        $summary = [
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'orders_count' => $ordersCount,
            'items_count' => $itemsCount,
            'gross_sales' => round($gross, 2),
            'discounts' => round($discounts, 2),
            'net_sales' => round($gross - $discounts, 2),
            'shipping' => round($shipping, 2),
            'total_sales' => round($totalSales, 2),
            'items_sales' => round($itemsSales, 2),
            'avg_order_value' => $ordersCount > 0 ? round($totalSales / $ordersCount, 2) : 0,
            'commission_confirmed' => round($commissionConfirmed, 2),
            'commission_pending' => round($commissionPending, 2),
            'platform_profit' => round($commissionConfirmed + $shipping, 2),
            'agency_due_confirmed' => round($agencyDueConfirmed, 2),
            'agency_settled' => round($agencySettled, 2),
        ];

        // السلسلة اليومية
        $dailyRows = (clone $base)->selectRaw('DATE(created_at) as day, SUM(total) as sales, COUNT(*) as orders_count')
            ->groupBy('day')->get()->keyBy('day');
        $daily = [];
        $cursor = $from->copy()->startOfDay();
        $guard = 0;
        while ($cursor->lte($to) && $guard < 400) {
            $key = $cursor->format('Y-m-d');
            $daily[] = [
                'date' => $key,
                'label' => $cursor->locale('ar')->translatedFormat('d M'),
                'sales' => round((float) ($dailyRows[$key]->sales ?? 0), 2),
                'orders_count' => (int) ($dailyRows[$key]->orders_count ?? 0),
            ];
            $cursor->addDay();
            $guard++;
        }

        // حسب الوكالة
        $agencyRows = DB::table('orders as o')
            ->whereNotNull('o.store_id')
            ->where('o.status', '!=', Order::STATUS_CANCELLED)
            ->whereBetween('o.created_at', [$from, $to])
            ->groupBy('o.store_id')
            ->selectRaw('o.store_id, COUNT(*) as orders_count, SUM(o.total) as sales, SUM(o.items_subtotal) as items_subtotal, SUM(o.discount_total) as discounts, SUM(o.commission_total) as commission')
            ->get()->keyBy('store_id');
        $stores = Store::orderBy('name')->get();
        $byAgency = $stores->map(function ($store) use ($agencyRows, $from, $to) {
            $row = $agencyRows[$store->id] ?? null;
            $comm = (float) Commission::where('store_id', $store->id)->where('status', '!=', Commission::STATUS_CANCELLED)
                ->whereHas('order', fn ($q) => $q->whereBetween('created_at', [$from, $to]))->sum('amount');
            return [
                'store_id' => $store->id,
                'name' => $store->name,
                'orders_count' => (int) ($row->orders_count ?? 0),
                'sales' => round((float) ($row->sales ?? 0), 2),
                'commission' => round($comm, 2),
                'agency_due' => round((float) ($row->sales ?? 0) - $comm, 2),
            ];
        })->sortByDesc('sales')->values();

        // حسب الفئة
        $byCategory = DB::table('order_items as oi')
            ->join('orders as o', 'o.id', '=', 'oi.order_id')
            ->join('products as p', 'p.id', '=', 'oi.product_id')
            ->join('categories as c', 'c.id', '=', 'p.category_id')
            ->whereNotNull('o.store_id')
            ->where('o.status', '!=', Order::STATUS_CANCELLED)
            ->whereIn('oi.status', ['pending', 'confirmed'])
            ->whereBetween('o.created_at', [$from, $to])
            ->groupBy('c.id', 'c.name')
            ->selectRaw('c.id, c.name, SUM(oi.quantity) as quantity, SUM(oi.line_total) as sales')
            ->orderByDesc('sales')->get()
            ->map(fn ($r) => ['id' => $r->id, 'name' => $r->name, 'quantity' => (int) $r->quantity, 'sales' => round((float) $r->sales, 2)]);

        // حسب الماركة
        $byBrand = DB::table('order_items as oi')
            ->join('orders as o', 'o.id', '=', 'oi.order_id')
            ->whereNotNull('o.store_id')
            ->where('o.status', '!=', Order::STATUS_CANCELLED)
            ->whereIn('oi.status', ['pending', 'confirmed'])
            ->whereBetween('o.created_at', [$from, $to])
            ->groupBy('oi.brand_name')
            ->selectRaw('oi.brand_name as name, SUM(oi.quantity) as quantity, SUM(oi.line_total) as sales')
            ->orderByDesc('sales')->get()
            ->map(fn ($r) => ['name' => $r->name ?: 'بدون ماركة', 'quantity' => (int) $r->quantity, 'sales' => round((float) $r->sales, 2)]);

        // الأصناف الأكثر طلباً
        $topProducts = DB::table('order_items as oi')
            ->join('orders as o', 'o.id', '=', 'oi.order_id')
            ->whereNotNull('o.store_id')
            ->where('o.status', '!=', Order::STATUS_CANCELLED)
            ->whereIn('oi.status', ['pending', 'confirmed'])
            ->whereBetween('o.created_at', [$from, $to])
            ->groupBy('oi.product_name', 'oi.brand_name', 'oi.product_slug')
            ->selectRaw('oi.product_name, oi.brand_name, oi.product_slug, SUM(oi.quantity) as quantity, SUM(oi.line_total) as sales')
            ->orderByDesc('quantity')->limit(10)->get()
            ->map(fn ($r) => [
                'product_name' => $r->product_name,
                'brand_name' => $r->brand_name,
                'product_slug' => $r->product_slug,
                'quantity' => (int) $r->quantity,
                'sales' => round((float) $r->sales, 2),
            ]);

        return $this->ok([
            'summary' => $summary,
            'daily' => $daily,
            'by_agency' => $byAgency,
            'by_category' => $byCategory,
            'by_brand' => $byBrand,
            'top_products' => $topProducts,
        ]);
    }
}
