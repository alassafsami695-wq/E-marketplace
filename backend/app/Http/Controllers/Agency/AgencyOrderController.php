<?php

namespace App\Http\Controllers\Agency;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\OrderItem;
use App\Services\OrderService;
use Illuminate\Http\Request;

class AgencyOrderController extends Controller
{
    public function __construct(private OrderService $orderService) {}

    public function index(Request $request)
    {
        $store = $this->agencyStore($request);
        $query = Order::where('store_id', $store->id)->with(['items', 'user', 'commission', 'histories']);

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

        $perPage = min(50, max(1, (int) $request->input('per_page', 10)));
        $paginator = $query->latest()->paginate($perPage)->withQueryString();

        $counts = [];
        foreach (['pending_confirmation', 'confirmed', 'preparing', 'at_sorting', 'shipped', 'delivered', 'cancelled'] as $status) {
            $counts[$status] = Order::where('store_id', $store->id)->where('status', $status)->count();
        }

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

    public function show(Request $request, int $id)
    {
        $store = $this->agencyStore($request);
        $order = $this->findOwnOrder($store->id, $id);

        return $this->ok(new OrderResource($this->loadFull($order->id)));
    }

    public function confirm(Request $request, int $id)
    {
        $store = $this->agencyStore($request);
        $order = $this->findOwnOrder($store->id, $id);

        $order = $this->orderService->confirmOrder($order, $request->user());

        return $this->ok(new OrderResource($this->loadFull($order->id)), 'تم تأكيد توفر القطع بنجاح وتم إشعار الزبون.');
    }

    public function rejectItem(Request $request, int $orderId, int $itemId)
    {
        $store = $this->agencyStore($request);
        $order = $this->findOwnOrder($store->id, $orderId);
        $item = OrderItem::where('order_id', $order->id)->findOrFail($itemId);

        $data = $request->validate([
            'reason' => ['required', 'string', 'max:300'],
        ]);

        $order = $this->orderService->rejectItem($order, $item, $data['reason'], $request->user());

        return $this->ok(new OrderResource($this->loadFull($order->id)), 'تم رفض القطعة وتحديث الطلب وإشعار الزبون.');
    }

    public function updateStatus(Request $request, int $id)
    {
        $store = $this->agencyStore($request);
        $order = $this->findOwnOrder($store->id, $id);

        $data = $request->validate([
            'status' => ['required', 'in:preparing,at_sorting'],
            'note' => ['nullable', 'string', 'max:300'],
        ]);

        $order = $this->orderService->transition($order, $data['status'], $request->user(), ['note' => $data['note'] ?? null]);

        return $this->ok(new OrderResource($this->loadFull($order->id)), 'تم تحديث حالة الطلب بنجاح.');
    }

    private function findOwnOrder(int $storeId, int $id): Order
    {
        $order = Order::where('store_id', $storeId)->where('is_master', false)->findOrFail($id);
        return $order;
    }

    private function loadFull(int $id): Order
    {
        return Order::with(['items.variant', 'items.returnRequests', 'user', 'histories', 'commission', 'store', 'parent', 'returnRequests.item', 'returnRequests.store', 'returnRequests.user'])->findOrFail($id);
    }
}
