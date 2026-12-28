<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ReturnRequestResource;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Models\ReturnRequest;
use App\Services\AuditService;
use App\Services\EscrowService;
use App\Services\NotificationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ReturnController extends Controller
{
    public function __construct(private NotificationService $notifications, private EscrowService $escrow) {}

    public function index(Request $request)
    {
        $returns = ReturnRequest::with(['item', 'store', 'order.parent'])
            ->where('user_id', $request->user()->id)
            ->latest()->get();

        return $this->ok(ReturnRequestResource::collection($returns));
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'order_item_id' => ['required', 'integer', 'exists:order_items,id'],
            'type' => ['required', 'in:exchange,return'],
            'reason' => ['required', 'string', 'max:255'],
            'reason_code' => ['nullable', Rule::in(array_keys(ReturnRequest::REASON_CODES))],
            'requested_size' => ['nullable', 'required_if:type,exchange', 'string', 'max:30'],
        ]);

        $user = $request->user();
        $item = OrderItem::with(['order', 'store.user'])->findOrFail($data['order_item_id']);
        abort_unless($user->isCustomer() && $item->order?->user_id === $user->id, 404);
        $return = DB::transaction(function () use ($item, $user, $data) {
            $order = $this->escrow->lockOrder($item->order);
            $item->refresh();

            if ($order->status !== Order::STATUS_DELIVERED) {
                throw ValidationException::withMessages(['order_item_id' => 'يمكن طلب الاستبدال أو الإرجاع بعد تسليم الطلب فقط.']);
            }
            $deadline = $order->inspection_ends_at ?? $order->delivered_at?->copy()->addDays(EscrowService::INSPECTION_DAYS);
            if (! $deadline?->gt(now()) || $order->dispute()->whereIn('status', ['open', 'refunded'])->exists()) {
                throw ValidationException::withMessages(['order_item_id' => 'لا يمكن تقديم طلب إرجاع لهذه القطعة حالياً.']);
            }
            if ($item->status !== 'confirmed') {
                throw ValidationException::withMessages(['order_item_id' => 'هذه القطعة غير مؤهلة للاستبدال أو الإرجاع.']);
            }
            if ($item->returnRequests()->whereNotIn('status', ['rejected', 'cancelled'])->exists()) {
                throw ValidationException::withMessages(['order_item_id' => 'يوجد طلب استبدال أو إرجاع قائم بالفعل لهذه القطعة.']);
            }
            if ($data['type'] === 'exchange') {
                $available = $item->product_id && $data['requested_size'] !== $item->size
                    && ProductVariant::where('product_id', $item->product_id)->where('color', $item->color)
                        ->where('size', $data['requested_size'])->where('is_available', true)
                        ->where('stock_quantity', '>=', $item->quantity)->exists();
                if (! $available) {
                    throw ValidationException::withMessages(['requested_size' => 'يرجى اختيار مقاس مختلف ومتوفر من اللون نفسه.']);
                }
            }

            $order->commission()->lockForUpdate()->first();
            $return = ReturnRequest::create([
                'reference' => 'RT-'.now()->format('ymd').'-'.strtoupper(Str::random(4)),
                'order_id' => $order->id,
                'order_item_id' => $item->id,
                'user_id' => $user->id,
                'store_id' => $item->store_id,
                'type' => $data['type'],
                'reason' => $data['reason'],
                'reason_code' => $data['reason_code'] ?? 'other',
                'requested_size' => $data['requested_size'] ?? null,
                'status' => 'requested',
                'timeline' => [[
                    'status' => 'requested',
                    'note' => 'تم تقديم طلب '.($data['type'] === 'exchange' ? 'استبدال المقاس' : 'الإرجاع').' من الزبون',
                    'at' => now()->toIso8601String(),
                    'by' => $user->name,
                ]],
            ]);

            AuditService::record($user->id, 'return.requested', $return->id, ['reason_code' => $return->reason_code]);

            return $return;
        }, 3);

        $this->notifications->send(
            $item->store?->user,
            'طلب استبدال/إرجاع جديد #'.$return->reference,
            'لديك طلب '.($data['type'] === 'exchange' ? 'استبدال مقاس' : 'إرجاع').' للقطعة «'.$item->product_name.'». يرجى مراجعته من لوحة الوكالة.',
            ['type' => 'return_requested', 'return_id' => $return->id],
            '/agency/returns'
        );
        $this->notifications->sendToAdmins(
            'طلب استبدال/إرجاع جديد #'.$return->reference,
            'تم تقديم طلب '.($data['type'] === 'exchange' ? 'استبدال' : 'إرجاع').' من الزبون '.$user->name.' لدى وكالة '.($item->store?->name ?? ''),
            ['type' => 'return_requested', 'return_id' => $return->id],
            '/admin/returns'
        );

        return $this->ok(new ReturnRequestResource($return->load(['item', 'store', 'order.parent'])), 'تم تقديم الطلب بنجاح، ستراجعه الوكالة قريباً.', 201);
    }
}
