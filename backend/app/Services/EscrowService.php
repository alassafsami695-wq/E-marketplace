<?php

namespace App\Services;

use App\Models\Commission;
use App\Models\Order;
use App\Models\OrderDispute;
use App\Models\ReturnRequest;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class EscrowService
{
    public const INSPECTION_DAYS = 3;

    public const CASHBACK_PERCENT = 2;

    public function __construct(private WalletService $wallet, private NotificationService $notifications) {}

    public function lockOrder(Order $order): Order
    {
        $root = Order::query()->lockForUpdate()->findOrFail($order->parent_id ?? $order->id);

        return $order->parent_id ? Order::query()->lockForUpdate()->findOrFail($order->id) : $root;
    }

    public function hasActiveReturn(Order $order): bool
    {
        return ReturnRequest::where('order_id', $order->id)->whereIn('status', ReturnRequest::ACTIVE_STATUSES)->exists();
    }

    public function accept(Order $order, User $buyer): void
    {
        DB::transaction(function () use ($order, $buyer) {
            $order = $this->lockOrder($order);
            $this->assertInspectionOpen($order, $buyer);
            $order->forceFill(['buyer_accepted_at' => now()])->save();
            AuditService::record($buyer->id, 'escrow.accepted', $order->id);
            $this->releaseLocked($order);
        }, 3);
    }

    public function open(Order $order, User $buyer, string $reason): OrderDispute
    {
        return DB::transaction(function () use ($order, $buyer, $reason) {
            $order = $this->lockOrder($order);
            $this->assertInspectionOpen($order, $buyer);
            if (ReturnRequest::where('order_id', $order->id)->whereNotIn('status', ['rejected', 'cancelled'])->exists()) {
                throw ValidationException::withMessages(['order' => 'يوجد طلب إرجاع أو استبدال لهذا الطلب.']);
            }

            $dispute = $order->dispute()->create(['reason' => $reason]);
            AuditService::record($buyer->id, 'dispute.opened', $dispute->id);
            DB::afterCommit(function () use ($order, $dispute) {
                $data = ['type' => 'dispute_opened', 'dispute_id' => $dispute->id];
                $this->notifications->send($order->store?->user, 'نزاع جديد', 'قدّم المشتري نزاعاً على الطلب '.$order->order_number, $data, '/agency/disputes');
                $this->notifications->sendToAdmins('نزاع جديد', 'الطلب '.$order->order_number.' بحاجة إلى مراجعة.', $data, '/admin/protection');
            });

            return $dispute->refresh();
        }, 3);
    }

    public function respond(OrderDispute $dispute, User $seller, string $response): OrderDispute
    {
        return DB::transaction(function () use ($dispute, $seller, $response) {
            $order = $this->lockOrder($dispute->order);
            abort_unless($seller->store?->id === $order->store_id, 404);
            $dispute->refresh();
            $this->assertDisputeOpen($dispute);
            $dispute->update(['seller_response' => $response]);
            AuditService::record($seller->id, 'dispute.responded', $dispute->id);

            return $dispute;
        }, 3);
    }

    public function resolve(OrderDispute $dispute, User $admin, string $outcome, string $note): OrderDispute
    {
        return DB::transaction(function () use ($dispute, $admin, $outcome, $note) {
            $order = $this->lockOrder($dispute->order);
            $dispute->refresh();
            $this->assertDisputeOpen($dispute);
            $dispute->update(['status' => $outcome, 'resolution_note' => $note]);
            if ($outcome === 'refunded') {
                $commission = $order->commission()->lockForUpdate()->firstOrFail();
                $this->wallet->post($order->user_id, "dispute:{$dispute->id}", 'dispute_refund', WalletService::minor($order->total), $admin->id);
                $order->update(['payment_status' => 'refunded']);
                $commission->update(['status' => Commission::STATUS_CANCELLED]);
            } else {
                $order->forceFill(['buyer_accepted_at' => now()])->save();
                $this->releaseLocked($order);
            }

            AuditService::record($admin->id, 'dispute.resolved', $dispute->id, ['outcome' => $outcome]);
            DB::afterCommit(function () use ($order, $dispute, $outcome) {
                $customerOrder = $order->parent ?? $order;
                $body = $outcome === 'refunded' ? 'تم رد مبلغ الطلب محل النزاع إلى المحفظة.' : 'تم إنهاء النزاع واعتماد مستحقات الوكالة.';
                $data = ['type' => 'dispute_resolved', 'dispute_id' => $dispute->id, 'order_number' => $customerOrder->order_number];
                $this->notifications->send($order->user, 'قرار النزاع', $body, $data, '/account/orders/'.$customerOrder->order_number);
                $this->notifications->send($order->store?->user, 'قرار النزاع', $body, $data, '/agency/disputes');
            });

            return $dispute;
        }, 3);
    }

    public function process(?int $storeId = null): void
    {
        Order::query()->whereNotNull('inspection_ends_at')->where('status', Order::STATUS_DELIVERED)
            ->when($storeId, fn ($query) => $query->where('store_id', $storeId))
            ->where('inspection_ends_at', '<=', now())
            ->whereHas('commission', function ($query) {
                $query->where('status', Commission::STATUS_PENDING)
                    ->orWhere(fn ($query) => $query->whereIn('status', [Commission::STATUS_CONFIRMED, Commission::STATUS_SETTLED])
                        ->where('base_amount', '>=', 0.25)
                        ->whereNull('orders.cashback_processed_at'));
            })
            ->chunkById(100, function ($orders) {
                foreach ($orders as $order) {
                    DB::transaction(fn () => $this->releaseLocked($this->lockOrder($order)), 3);
                }
            });
    }

    private function releaseLocked(Order $order): void
    {
        $inspectionEnded = $order->inspection_ends_at?->lte(now());
        if ((! $inspectionEnded && ! $order->buyer_accepted_at) || $order->payment_status !== 'paid'
            || $this->hasActiveReturn($order) || $order->dispute()->where('status', 'open')->exists()) {
            return;
        }

        $commission = $order->commission()->lockForUpdate()->firstOrFail();
        if ($commission->status === Commission::STATUS_PENDING) {
            $commission->update(['status' => Commission::STATUS_CONFIRMED]);
            AuditService::record(null, 'escrow.released', $order->id);
        }

        if ($inspectionEnded && ! $order->cashback_processed_at && in_array($commission->status, [Commission::STATUS_CONFIRMED, Commission::STATUS_SETTLED], true)) {
            $refunds = ReturnRequest::where('order_id', $order->id)->sum('refund_amount');
            $net = max(0, (float) $order->items_subtotal - (float) $order->discount_total - (float) $refunds);
            $cashback = (int) round(WalletService::minor($net) * self::CASHBACK_PERCENT / 100);
            $this->wallet->post($order->user_id, "cashback:{$order->id}", 'cashback', $cashback);
            $order->forceFill(['cashback_processed_at' => now()])->save();
        }
    }

    private function assertInspectionOpen(Order $order, User $buyer): void
    {
        abort_unless($buyer->isCustomer() && $order->user_id === $buyer->id, 404);

        if ($order->status !== Order::STATUS_DELIVERED || ! $order->inspection_ends_at?->gt(now())
            || $order->buyer_accepted_at || $order->dispute()->exists()) {
            throw ValidationException::withMessages(['order' => 'فترة مراجعة الطلب غير متاحة.']);
        }
    }

    private function assertDisputeOpen(OrderDispute $dispute): void
    {
        if ($dispute->status !== 'open') {
            throw ValidationException::withMessages(['dispute' => 'تم البت في هذا النزاع.']);
        }
    }
}
