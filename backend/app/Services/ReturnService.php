<?php

namespace App\Services;

use App\Models\Commission;
use App\Models\ProductVariant;
use App\Models\ReturnRequest;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ReturnService
{
    public const TRANSITIONS = [
        'requested' => ['approved', 'rejected'],
        'approved' => ['received', 'rejected'],
        'received' => ['inspection_passed', 'inspection_failed', 'completed'],
        'rejected' => [],
        'completed' => [],
        'cancelled' => [],
    ];

    public const STATUS_LABELS = [
        'requested' => 'بانتظار موافقة الوكالة',
        'approved' => 'تمت الموافقة',
        'rejected' => 'مرفوض',
        'received' => 'تم استلام القطعة',
        'completed' => 'تم الاستبدال / الإرجاع',
        'inspection_passed' => 'اجتاز الفحص',
        'inspection_failed' => 'لم يجتز الفحص',
        'cancelled' => 'ملغي',
    ];

    public function __construct(
        private NotificationService $notifications,
        private EscrowService $escrow,
        private WalletService $wallet,
    ) {}

    public function updateStatus(ReturnRequest $return, string $status, ?string $note, User $actor, bool $isAdmin): ReturnRequest
    {
        $return = DB::transaction(function () use ($return, $status, $note, $actor, $isAdmin) {
            $order = $this->escrow->lockOrder($return->order);
            $return->refresh();
            $allowed = self::TRANSITIONS[$return->status] ?? [];
            if (! in_array($status, $allowed, true)) {
                throw ValidationException::withMessages([
                    'status' => 'انتقال الحالة غير مسموح من «'.(self::STATUS_LABELS[$return->status] ?? $return->status).'» إلى «'.(self::STATUS_LABELS[$status] ?? $status).'».',
                ]);
            }

            if ($status === 'completed' && $return->inspection_status !== 'passed') {
                throw ValidationException::withMessages(['status' => 'يجب اجتياز الفحص قبل إكمال الطلب.']);
            }
            if (str_starts_with($status, 'inspection_') && $return->inspection_status === 'passed') {
                throw ValidationException::withMessages(['status' => 'تم تسجيل نتيجة الفحص بالفعل.']);
            }
            if ($status === 'completed') {
                $item = $return->item;
                if ($return->type === 'exchange') {
                    $replacement = ProductVariant::where('product_id', $item->product_id)->where('color', $item->color)
                        ->where('size', $return->requested_size)->lockForUpdate()->first();
                    if (! $replacement?->isPurchasable() || $replacement->stock_quantity < $item->quantity) {
                        throw ValidationException::withMessages(['requested_size' => 'المقاس المطلوب غير متوفر بالكمية المطلوبة.']);
                    }
                    $replacement->decrement('stock_quantity', $item->quantity);
                } else {
                    $commission = $order->commission()->lockForUpdate()->firstOrFail();
                    $net = round((float) $item->agency_earning + (float) $item->commission_amount, 2);
                    $alreadyRefunded = (float) ReturnRequest::where('order_id', $order->id)->sum('refund_amount');
                    $refund = min($net, max(0, round((float) $order->items_subtotal - (float) $order->discount_total - $alreadyRefunded, 2)));
                    $sellerShare = min($refund, (float) $item->agency_earning);
                    if ($commission->status === Commission::STATUS_SETTLED && $sellerShare > 0) {
                        DB::table('seller_recoveries')->insert([
                            'store_id' => $order->store_id,
                            'return_request_id' => $return->id,
                            'amount' => $sellerShare,
                        ]);
                    } elseif ($commission->status !== Commission::STATUS_SETTLED) {
                        $commission->update([
                            'base_amount' => max(0, round((float) $commission->base_amount - $refund, 2)),
                            'agency_amount' => max(0, round((float) $commission->agency_amount - $sellerShare, 2)),
                            'amount' => max(0, round((float) $commission->amount - ($refund - $sellerShare), 2)),
                        ]);
                    }
                    $this->wallet->post($order->user_id, "return:{$return->id}", 'return_refund', WalletService::minor($refund), $actor->id);
                    $return->refund_amount = $refund;
                }
            }

            $timeline = $return->timeline ?? [];
            $timeline[] = [
                'status' => $status,
                'note' => $note ?: (self::STATUS_LABELS[$status] ?? $status),
                'at' => now()->toIso8601String(),
                'by' => $actor->name,
            ];

            $newStatus = match ($status) {
                'inspection_passed' => 'received',
                'inspection_failed' => 'rejected',
                default => $status,
            };
            $return->inspection_status = match ($status) {
                'received' => 'pending',
                'inspection_passed' => 'passed',
                'inspection_failed' => 'failed',
                default => $return->inspection_status,
            };
            $attrs = ['status' => $newStatus, 'timeline' => $timeline];
            if ($isAdmin) {
                $attrs['admin_note'] = $note ?: $return->admin_note;
            } else {
                $attrs['agency_note'] = $note ?: $return->agency_note;
            }
            $return->update($attrs);
            AuditService::record($actor->id, 'return.'.$status, $return->id);

            return $return;
        }, 3);
        $return->load(['item', 'store.user', 'order', 'user']);

        // إشعار الزبون
        $this->notifications->send(
            $return->user,
            'تحديث على طلب الاستبدال/الإرجاع #'.$return->reference,
            'حالة الطلب الآن: «'.(self::STATUS_LABELS[$status] ?? $status).'»'.($note ? ' — '.$note : ''),
            ['type' => 'return_updated', 'return_id' => $return->id],
            '/account/returns'
        );

        // إشعار الوكالة عند تحديث الإدارة
        if ($isAdmin && $return->store?->user) {
            $this->notifications->send(
                $return->store->user,
                'تحديث على المرتجع #'.$return->reference,
                'قامت الإدارة بتحديث حالة المرتجع إلى «'.(self::STATUS_LABELS[$status] ?? $status).'».',
                ['type' => 'return_updated', 'return_id' => $return->id],
                '/agency/returns'
            );
        }

        return $return->fresh(['item', 'store', 'order', 'user']);
    }
}
