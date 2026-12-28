<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\OrderService;
use Illuminate\Http\Request;

class AdminOrderController extends Controller
{
    public function __construct(private OrderService $orderService) {}

    public function index(Request $request)
    {
        $query = Order::whereNull('parent_id')->with(['store', 'user', 'children.store', 'children.items', 'items', 'histories']);

        if ($request->filled('status')) {
            $statuses = array_filter(explode(',', (string) $request->input('status')));
            $query->whereIn('status', $statuses);
        }
        if ($request->filled('q')) {
            $term = trim((string) $request->input('q'));
            $query->where(function ($q) use ($term) {
                $q->where('order_number', 'like', "%{$term}%")
                    ->orWhere('shipping_name', 'like', "%{$term}%")
                    ->orWhere('shipping_phone', 'like', "%{$term}%");
            });
        }
        if ($request->filled('store_id')) {
            $storeId = (int) $request->input('store_id');
            $query->where(function ($q) use ($storeId) {
                $q->where('store_id', $storeId)->orWhereHas('children', fn ($c) => $c->where('store_id', $storeId));
            });
        }
        if ($request->filled('from')) {
            $query->whereDate('created_at', '>=', $request->input('from'));
        }
        if ($request->filled('to')) {
            $query->whereDate('created_at', '<=', $request->input('to'));
        }

        $counts = [];
        $statusCounts = Order::whereNull('parent_id')->selectRaw('status, COUNT(*) as c')->groupBy('status')->pluck('c', 'status');
        foreach (array_keys(Order::STATUS_LABELS) as $status) {
            $counts[$status] = (int) ($statusCounts[$status] ?? 0);
        }
        $counts['all'] = array_sum($counts);

        $perPage = min(50, max(1, (int) $request->input('per_page', 12)));
        $paginator = $query->latest()->paginate($perPage)->withQueryString();

        return response()->json([
            'success' => true,
            'message' => 'تم بنجاح',
            'data' => OrderResource::collection(collect($paginator->items()))->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'counts' => $counts,
        ]);
    }

    public function show(int $id)
    {
        $order = Order::with([
            'store', 'user', 'histories', 'commission', 'parent', 'items.variant', 'items.returnRequests',
            'children.store', 'children.user', 'children.items.variant', 'children.items.returnRequests',
            'children.histories', 'children.commission', 'returnRequests.item', 'returnRequests.store', 'returnRequests.user',
        ])->findOrFail($id);

        return $this->ok(new OrderResource($order));
    }

    public function updateStatus(Request $request, int $id)
    {
        $data = $request->validate([
            'status' => ['required', 'in:confirmed,preparing,at_sorting,shipped,delivered,cancelled'],
            'note' => ['nullable', 'string', 'max:400'],
            'cancel_reason' => ['nullable', 'string', 'max:300'],
        ]);

        $order = Order::findOrFail($id);
        $this->orderService->transition($order, $data['status'], $request->user(), [
            'note' => $data['note'] ?? null,
            'cancel_reason' => $data['cancel_reason'] ?? null,
        ]);

        $fresh = Order::with([
            'store', 'user', 'histories', 'commission', 'parent', 'items.variant', 'items.returnRequests',
            'children.store', 'children.user', 'children.items.variant', 'children.histories', 'children.commission',
            'returnRequests.item', 'returnRequests.store', 'returnRequests.user',
        ])->findOrFail($id);

        return $this->ok(new OrderResource($fresh), 'تم تحديث حالة الطلب بنجاح');
    }
}
