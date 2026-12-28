<?php

namespace App\Services;

use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class WalletService
{
    public static function minor(float|string $amount): int
    {
        return (int) round((float) $amount * 100);
    }

    public function balance(int $userId): int
    {
        return (int) DB::table('wallet_entries')->where('user_id', $userId)->sum('amount_minor');
    }

    // Call inside the transaction that owns the underlying order or credit.
    public function post(int $userId, string $reference, string $type, int $amount, ?int $actorId = null): void
    {
        if ($amount === 0) {
            return;
        }

        User::query()->lockForUpdate()->findOrFail($userId);
        if (DB::table('wallet_entries')->where('reference', $reference)->exists()) {
            return;
        }
        if ($amount < 0 && $this->balance($userId) < -$amount) {
            throw ValidationException::withMessages(['wallet' => 'رصيد المحفظة غير كافٍ.']);
        }

        DB::table('wallet_entries')->insert([
            'user_id' => $userId,
            'reference' => $reference,
            'type' => $type,
            'amount_minor' => $amount,
            'created_at' => now(),
        ]);
        AuditService::record($actorId, 'wallet.'.$type, $userId, ['reference' => $reference, 'amount_minor' => $amount]);
    }

    public function reconcileCheckout(Order $order, ?int $actorId, float $previousTotal, bool $previouslyPaid): void
    {
        $paid = self::minor($order->wallet_paid);
        $remaining = $order->status === Order::STATUS_CANCELLED ? 0 : self::minor($order->total);
        $credit = max(0, $paid - $remaining);

        if ($credit > 0) {
            $this->post($order->user_id, "checkout-adjustment:{$order->id}:{$paid}", 'checkout_refund', $credit, $actorId);
            $order->forceFill(['wallet_paid' => ($paid - $credit) / 100])->save();
        }

        $cardReversal = $previouslyPaid && $order->payment_method === 'card'
            ? max(0, self::minor($previousTotal) - $remaining - $credit)
            : 0;
        $this->post($order->user_id, "mock-card-reversal:{$order->id}:{$remaining}", 'mock_card_refund', $cardReversal, $actorId);

        if ($order->status === Order::STATUS_CANCELLED && ($previouslyPaid || $credit > 0)) {
            $order->update(['payment_status' => 'refunded']);
        } elseif ($remaining > 0 && self::minor($order->wallet_paid) >= $remaining) {
            $order->update(['payment_status' => 'paid']);
        }
    }
}
