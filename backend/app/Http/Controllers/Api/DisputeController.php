<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\OrderDispute;
use App\Services\EscrowService;
use Illuminate\Http\Request;

class DisputeController extends Controller
{
    public function __construct(private EscrowService $escrow) {}

    public function accept(Request $request, Order $order)
    {
        $this->escrow->accept($order, $request->user());

        return $this->ok(null, 'تم تأكيد الاستلام.');
    }

    public function store(Request $request, Order $order)
    {
        abort_unless($order->user_id === $request->user()->id, 404);
        $data = $request->validate(['reason' => ['required', 'string', 'max:1000']]);

        return $this->ok($this->escrow->open($order, $request->user(), $data['reason']), 'تم فتح النزاع.', 201);
    }

    public function index(Request $request)
    {
        $query = OrderDispute::with('order:id,order_number,store_id')
            ->latest('id');
        if ($request->user()->isAgency()) {
            $store = $this->agencyStore($request);
            $query->whereHas('order', fn ($orders) => $orders->where('store_id', $store->id));
        }
        $page = $query->paginate(20);

        return $this->ok(['items' => $page->items(), 'page' => $page->currentPage(), 'last_page' => $page->lastPage()]);
    }

    public function respond(Request $request, OrderDispute $dispute)
    {
        $data = $request->validate(['response' => ['required', 'string', 'max:1000']]);

        return $this->ok($this->escrow->respond($dispute, $request->user(), $data['response']));
    }

    public function resolve(Request $request, OrderDispute $dispute)
    {
        $data = $request->validate([
            'outcome' => ['required', 'in:refunded,released'],
            'note' => ['required', 'string', 'max:1000'],
        ]);

        return $this->ok($this->escrow->resolve($dispute, $request->user(), $data['outcome'], $data['note']));
    }
}
