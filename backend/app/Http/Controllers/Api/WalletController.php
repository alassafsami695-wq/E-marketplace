<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditService;
use App\Services\WalletService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class WalletController extends Controller
{
    public function __construct(private WalletService $wallet) {}

    public function show(Request $request)
    {
        $user = $request->user();
        abort_unless($user->isCustomer(), 403);

        $entries = DB::table('wallet_entries')->where('user_id', $user->id)
            ->latest('id')->paginate(20, ['id', 'type', 'amount_minor', 'created_at']);

        return $this->ok([
            'balance' => $this->wallet->balance($user->id) / 100,
            'entries' => $entries->items(),
            'page' => $entries->currentPage(),
            'last_page' => $entries->lastPage(),
        ]);
    }

    public function credit(Request $request)
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'amount' => ['required', 'numeric', 'decimal:0,2', 'min:0.01', 'max:1000000'],
            'reference' => ['required', 'alpha_dash', 'max:64'],
            'reason' => ['required', 'string', 'max:250'],
        ]);
        $customer = User::where('email', $data['email'])->firstOrFail();
        abort_unless($customer->isCustomer(), 404);
        $actorId = $request->user()->id;

        DB::transaction(function () use ($customer, $actorId, $data) {
            User::query()->lockForUpdate()->findOrFail($customer->id);
            $reference = "compensation:{$customer->id}:{$data['reference']}";
            $entry = DB::table('wallet_entries')->where('reference', $reference)->first();
            $amount = WalletService::minor($data['amount']);
            if ($entry && (int) $entry->amount_minor !== $amount) {
                throw ValidationException::withMessages(['reference' => 'مرجع التعويض مستخدم لمبلغ آخر.']);
            }
            if (! $entry) {
                $this->wallet->post($customer->id, $reference, 'compensation', $amount, $actorId);
                AuditService::record($actorId, 'compensation.issued', $customer->id, ['reference' => $reference, 'reason' => $data['reason']]);
            }
        }, 3);

        return $this->ok(['balance' => $this->wallet->balance($customer->id) / 100], 'تم تسجيل التعويض.');
    }
}
