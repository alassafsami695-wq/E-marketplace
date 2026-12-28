<?php

namespace App\Http\Controllers\Agency;

use App\Http\Controllers\Controller;
use App\Http\Resources\CommissionResource;
use App\Http\Resources\PaymentResource;
use App\Models\Commission;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AgencyPayoutController extends Controller
{
    public function index(Request $request)
    {
        $store = $this->agencyStore($request);

        $due = (float) DB::table('seller_recoveries')->where('store_id', $store->id)->whereNull('payment_id')->sum('amount');

        $summary = [
            'recovery_due' => $due,
            'pending' => round((float) Commission::where('store_id', $store->id)->where('status', Commission::STATUS_PENDING)->sum('agency_amount'), 2),
            'available' => max(0, round((float) Commission::payable()->where('store_id', $store->id)->sum('agency_amount') - $due, 2)),
            'settled' => round((float) Commission::where('store_id', $store->id)->where('status', Commission::STATUS_SETTLED)->sum('agency_amount'), 2),
            'payouts_total' => round((float) Payment::where('store_id', $store->id)->where('status', 'paid')->sum('amount'), 2),
            'commission_rate' => (float) $store->commission_rate,
        ];

        $commissions = Commission::with(['order', 'payment'])
            ->where('store_id', $store->id)
            ->latest()->limit(60)->get();

        $payments = Payment::where('store_id', $store->id)->latest()->limit(30)->get();

        return $this->ok([
            'summary' => $summary,
            'commissions' => CommissionResource::collection($commissions),
            'payments' => PaymentResource::collection($payments),
        ]);
    }
}
