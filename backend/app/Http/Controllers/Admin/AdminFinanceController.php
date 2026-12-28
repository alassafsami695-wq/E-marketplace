<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\CommissionResource;
use App\Http\Resources\PaymentResource;
use App\Models\Commission;
use App\Models\Payment;
use App\Models\Store;
use App\Services\AuditService;
use App\Services\EscrowService;
use App\Services\NotificationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AdminFinanceController extends Controller
{
    public function __construct(private NotificationService $notifications, private EscrowService $escrow) {}

    public function commissions(Request $request)
    {
        $query = Commission::with(['order', 'store', 'payment']);
        if ($request->boolean('payable')) {
            $query->payable();
        }

        if ($request->filled('store_id')) {
            $query->where('store_id', (int) $request->input('store_id'));
        }
        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $perPage = min(50, max(1, (int) $request->input('per_page', 15)));
        $paginator = $query->latest()->paginate($perPage)->withQueryString();

        $summary = [
            'pending_platform' => round((float) Commission::where('status', Commission::STATUS_PENDING)->sum('amount'), 2),
            'pending_agency' => round((float) Commission::where('status', Commission::STATUS_PENDING)->sum('agency_amount'), 2),
            'confirmed_platform' => round((float) Commission::where('status', Commission::STATUS_CONFIRMED)->sum('amount'), 2),
            'available_agency' => round((float) Commission::payable()->sum('agency_amount'), 2),
            'store_recovery_due' => $request->filled('store_id') ? (float) DB::table('seller_recoveries')
                ->where('store_id', $request->integer('store_id'))->whereNull('payment_id')->sum('amount') : 0,
            'settled_platform' => round((float) Commission::where('status', Commission::STATUS_SETTLED)->sum('amount'), 2),
            'settled_agency' => round((float) Commission::where('status', Commission::STATUS_SETTLED)->sum('agency_amount'), 2),
            'total_platform_earned' => round((float) Commission::whereIn('status', [Commission::STATUS_CONFIRMED, Commission::STATUS_SETTLED])->sum('amount'), 2),
            'total_agency_paid' => round((float) Payment::where('status', 'paid')->sum('amount'), 2),
        ];

        return response()->json([
            'success' => true,
            'message' => 'تم بنجاح',
            'data' => CommissionResource::collection(collect($paginator->items()))->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'summary' => $summary,
        ]);
    }

    public function payments(Request $request)
    {
        $query = Payment::with(['store'])->withCount('commissions');
        if ($request->filled('store_id')) {
            $query->where('store_id', (int) $request->input('store_id'));
        }
        $paginator = $query->latest()->paginate(min(50, max(1, (int) $request->input('per_page', 12))));

        return $this->paginated($paginator, PaymentResource::class);
    }

    public function storePayment(Request $request)
    {
        $data = $request->validate([
            'store_id' => ['required', 'integer', 'exists:stores,id'],
            'method' => ['nullable', 'in:bank_transfer,wallet,cash'],
            'period_from' => ['nullable', 'date'],
            'period_to' => ['nullable', 'date', 'after_or_equal:period_from'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $store = Store::with('user')->findOrFail($data['store_id']);

        $this->escrow->process($store->id);
        [$payment, $commissions, $amount] = DB::transaction(function () use ($store, $data, $request) {
            Store::query()->lockForUpdate()->findOrFail($store->id);
            $commissions = Commission::with('order')
                ->where('store_id', $store->id)
                ->where('status', Commission::STATUS_CONFIRMED)
                ->when(! empty($data['period_from']), fn ($q) => $q->whereHas('order', fn ($o) => $o->whereDate('created_at', '>=', $data['period_from'])))
                ->when(! empty($data['period_to']), fn ($q) => $q->whereHas('order', fn ($o) => $o->whereDate('created_at', '<=', $data['period_to'])))
                ->orderBy('id')->lockForUpdate()->get()
                ->reject(fn ($commission) => $this->escrow->hasActiveReturn($commission->order));

            if ($commissions->isEmpty()) {
                throw ValidationException::withMessages(['store_id' => 'لا توجد مستحقات مؤكدة جاهزة للتسوية لهذه الوكالة. المستحقات تصبح قابلة للتسوية بعد تأكيد الاستلام أو انتهاء الفحص والبت في المطالبات.']);
            }

            $recoveries = DB::table('seller_recoveries')->where('store_id', $store->id)->whereNull('payment_id')->lockForUpdate()->get();
            $amount = round((float) $commissions->sum('agency_amount') - (float) $recoveries->sum('amount'), 2);
            if ($amount < 0 || ($amount === 0.0 && $recoveries->isEmpty())) {
                throw ValidationException::withMessages(['store_id' => 'لا يوجد صافي مستحقات للتسوية بعد خصم المرتجعات السابقة.']);
            }

            do {
                $reference = 'PAY-'.now()->format('ymd').'-'.strtoupper(Str::random(4));
            } while (Payment::where('reference', $reference)->exists());

            $payment = Payment::create([
                'store_id' => $store->id,
                'reference' => $reference,
                'amount' => $amount,
                'commissions_count' => $commissions->count(),
                'period_from' => $data['period_from'] ?? null,
                'period_to' => $data['period_to'] ?? null,
                'method' => $data['method'] ?? 'bank_transfer',
                'status' => 'paid',
                'notes' => $data['notes'] ?? null,
                'paid_at' => now(),
                'created_by' => $request->user()->id,
            ]);

            Commission::whereIn('id', $commissions->pluck('id'))->update([
                'status' => Commission::STATUS_SETTLED,
                'payment_id' => $payment->id,
            ]);

            DB::table('seller_recoveries')->whereIn('id', $recoveries->pluck('id'))->update(['payment_id' => $payment->id]);
            AuditService::record($request->user()->id, 'payout.recorded', $payment->id, ['store_id' => $store->id, 'amount' => $amount]);

            return [$payment, $commissions, $amount];
        }, 3);

        $this->notifications->send(
            $store->user,
            'تمت تسوية مستحقاتك المالية',
            'تم تسجيل تسوية محلية بمبلغ '.number_format($amount, 0)." ل.س إلى وكالة «{$store->name}» كتسوية لـ {$commissions->count()} طلب. رقم المرجع: {$payment->reference}",
            ['type' => 'payout_paid', 'payment_id' => $payment->id, 'reference' => $payment->reference],
            '/agency/payouts'
        );

        return $this->ok(new PaymentResource($payment->load(['store', 'commissions.order'])), 'تم تسجيل التسوية المالية محلياً', 201);
    }

    public function showPayment(int $id)
    {
        $payment = Payment::with(['store', 'commissions.order', 'commissions.store'])->findOrFail($id);

        return $this->ok(new PaymentResource($payment));
    }
}
