<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\OrderService;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function __construct(private OrderService $orderService) {}

    public function index(Request $request)
    {
        $user = $request->user();
        $orders = Order::where('user_id', $user->id)
            ->whereNull('parent_id')
            ->with(['children.store', 'children.items', 'items', 'store', 'histories'])
            ->latest()->paginate(min(20, max(1, (int) $request->input('per_page', 10))));

        return $this->paginated($orders, OrderResource::class);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.variant_id' => ['required', 'integer', 'distinct'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:20'],
            'coupon_code' => ['nullable', 'string', 'max:60'],
            'use_wallet' => ['nullable', 'boolean'],
            'wallet_amount' => ['nullable', 'numeric', 'decimal:0,2', 'min:0.01', 'max:9999999999.99'],
            'checkout_key' => ['nullable', 'string', 'max:64', 'alpha_dash'],
            'payment_method' => ['required', 'in:cod,card'],
            'shipping.name' => ['required', 'string', 'max:120'],
            'shipping.phone' => ['required', 'string', 'max:30'],
            'shipping.city' => ['required', 'string', 'max:80'],
            'shipping.district' => ['nullable', 'string', 'max:120'],
            'shipping.address' => ['required', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:500'],
            'save_address' => ['nullable', 'boolean'],
            'address_label' => ['nullable', 'string', 'max:60'],
        ]);

        $user = $request->user();
        abort_unless($user->isCustomer(), 403);
        $order = $this->orderService->placeOrder($user, $data);

        $order = $this->loadCustomerOrder($order->id);

        return $this->ok(new OrderResource($order), 'تم إنشاء الطلب بنجاح. الطلب الآن قيد التأكيد من الوكالة.', 201);
    }

    public function show(Request $request, string $orderNumber)
    {
        $order = Order::where('order_number', $orderNumber)
            ->where('user_id', $request->user()->id)
            ->whereNull('parent_id')
            ->firstOrFail();

        $order = $this->loadCustomerOrder($order->id);

        return $this->ok(new OrderResource($order));
    }

    public function cancel(Request $request, string $orderNumber)
    {
        $order = Order::where('order_number', $orderNumber)
            ->where('user_id', $request->user()->id)
            ->whereNull('parent_id')
            ->firstOrFail();

        $this->orderService->cancelByCustomer($order, $request->user());

        return $this->ok(new OrderResource($this->loadCustomerOrder($order->id)), 'تم إلغاء الطلب بنجاح');
    }

    public function track(Request $request)
    {
        $data = $request->validate([
            'order_number' => ['required', 'string', 'max:40'],
            'phone' => ['required', 'string', 'max:30'],
        ]);

        $order = Order::where('order_number', $data['order_number'])
            ->whereNull('parent_id')
            ->first();

        if (! $order || $order->shipping_phone !== $data['phone']) {
            return $this->fail('لم يتم العثور على طلب مطابق لهذه البيانات.', 404);
        }

        $order = $this->loadCustomerOrder($order->id);

        return $this->ok(new OrderResource($order));
    }

    private function loadCustomerOrder(int $id): Order
    {
        return Order::with([
            'store', 'histories', 'dispute', 'children.dispute', 'children.returnRequests.item', 'children.returnRequests.store',
            'items.product', 'items.returnRequests',
            'children.store', 'children.histories', 'children.items.product', 'children.items.returnRequests',
            'returnRequests.item', 'returnRequests.store',
        ])->findOrFail($id);
    }
}
