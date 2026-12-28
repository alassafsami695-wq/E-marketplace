<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\CommissionResource;
use App\Http\Resources\PaymentResource;
use App\Http\Resources\StoreResource;
use App\Models\Commission;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Store;
use App\Models\User;
use App\Services\NotificationService;
use App\Support\Slug;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdminStoreController extends Controller
{
    public function __construct(private NotificationService $notifications) {}

    public function index(Request $request)
    {
        $query = Store::with('user')->withCount(['products', 'orders']);
        if ($request->filled('q')) {
            $term = trim((string) $request->input('q'));
            $query->where(fn ($q) => $q->where('name', 'like', "%{$term}%")->orWhere('city', 'like', "%{$term}%")->orWhere('phone', 'like', "%{$term}%"));
        }
        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }
        $paginator = $query->latest()->paginate(min(50, max(1, (int) $request->input('per_page', 12))));

        return $this->paginated($paginator, StoreResource::class);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'owner_name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:30'],
            'password' => ['required', 'string', 'min:8'],
            'city' => ['nullable', 'string', 'max:80'],
            'address' => ['nullable', 'string', 'max:255'],
            'contact_name' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:2000'],
            'commission_rate' => ['required', 'numeric', 'min:0', 'max:100'],
            'status' => ['nullable', 'in:pending,active,suspended'],
        ]);

        $status = $data['status'] ?? Store::STATUS_ACTIVE;

        $store = DB::transaction(function () use ($data, $status) {
            $user = User::create([
                'name' => $data['owner_name'],
                'email' => strtolower($data['email']),
                'phone' => $data['phone'] ?? null,
                'password' => $data['password'],
                'role' => User::ROLE_AGENCY,
                'is_active' => $status === Store::STATUS_ACTIVE,
            ]);

            return Store::create([
                'user_id' => $user->id,
                'name' => $data['name'],
                'slug' => Slug::unique(Store::class, $data['name'], null, 'store'),
                'description' => $data['description'] ?? null,
                'contact_name' => $data['contact_name'] ?? $data['owner_name'],
                'phone' => $data['phone'] ?? null,
                'email' => strtolower($data['email']),
                'city' => $data['city'] ?? null,
                'address' => $data['address'] ?? null,
                'commission_rate' => $data['commission_rate'],
                'status' => $status,
            ]);
        });

        return $this->ok(new StoreResource($store->load(['user'])->loadCount(['products', 'orders'])), 'تم إنشاء الوكالة وحساب الدخول بنجاح', 201);
    }

    public function show(int $id)
    {
        $store = Store::with('user')->withCount(['products', 'orders'])->findOrFail($id);

        $salesTotal = (float) Order::where('store_id', $store->id)->where('status', '!=', Order::STATUS_CANCELLED)->sum('total');
        $stats = [
            'sales_total' => round($salesTotal, 2),
            'orders_total' => Order::where('store_id', $store->id)->count(),
            'orders_delivered' => Order::where('store_id', $store->id)->where('status', Order::STATUS_DELIVERED)->count(),
            'orders_pending' => Order::where('store_id', $store->id)->where('status', Order::STATUS_PENDING_CONFIRMATION)->count(),
            'products_approved' => $store->products()->where('approval_status', 'approved')->count(),
            'commission_pending' => round((float) Commission::where('store_id', $store->id)->where('status', Commission::STATUS_PENDING)->sum('agency_amount'), 2),
            'commission_available' => round((float) Commission::where('store_id', $store->id)->where('status', Commission::STATUS_CONFIRMED)->sum('agency_amount'), 2),
            'commission_settled' => round((float) Commission::where('store_id', $store->id)->where('status', Commission::STATUS_SETTLED)->sum('agency_amount'), 2),
            'payouts_total' => round((float) Payment::where('store_id', $store->id)->where('status', 'paid')->sum('amount'), 2),
        ];

        $commissions = Commission::with(['order', 'payment'])->where('store_id', $store->id)->latest()->limit(30)->get();
        $payments = Payment::where('store_id', $store->id)->latest()->limit(20)->get();

        return $this->ok([
            'store' => new StoreResource($store),
            'stats' => $stats,
            'commissions' => CommissionResource::collection($commissions),
            'payments' => PaymentResource::collection($payments),
        ]);
    }

    public function update(Request $request, int $id)
    {
        $store = Store::with('user')->findOrFail($id);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'owner_name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190', Rule::unique('users', 'email')->ignore($store->user_id)],
            'phone' => ['nullable', 'string', 'max:30'],
            'password' => ['nullable', 'string', 'min:8'],
            'city' => ['nullable', 'string', 'max:80'],
            'address' => ['nullable', 'string', 'max:255'],
            'contact_name' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:2000'],
            'commission_rate' => ['required', 'numeric', 'min:0', 'max:100'],
            'status' => ['required', 'in:pending,active,suspended'],
        ]);

        DB::transaction(function () use ($store, $data) {
            $userPayload = [
                'name' => $data['owner_name'],
                'email' => strtolower($data['email']),
                'phone' => $data['phone'] ?? null,
                'is_active' => $data['status'] === Store::STATUS_ACTIVE,
            ];
            if (! empty($data['password'])) {
                $userPayload['password'] = $data['password'];
            }
            $store->user->update($userPayload);
            $store->update([
                'name' => $data['name'],
                'contact_name' => $data['contact_name'] ?? $data['owner_name'],
                'phone' => $data['phone'] ?? null,
                'email' => strtolower($data['email']),
                'city' => $data['city'] ?? null,
                'address' => $data['address'] ?? null,
                'description' => $data['description'] ?? null,
                'commission_rate' => $data['commission_rate'],
                'status' => $data['status'],
            ]);
        });

        return $this->ok(new StoreResource($store->fresh(['user'])->loadCount(['products', 'orders'])), 'تم تحديث بيانات الوكالة بنجاح');
    }

    public function updateStatus(Request $request, int $id)
    {
        $store = Store::with('user')->findOrFail($id);
        $data = $request->validate(['status' => ['required', 'in:pending,active,suspended']]);

        if ($data['status'] === Store::STATUS_SUSPENDED && $store->user_id !== $request->user()->id) {
            $activeOrders = Order::where('store_id', $store->id)->whereNotIn('status', [Order::STATUS_DELIVERED, Order::STATUS_CANCELLED])->count();
            if ($activeOrders > 0) {
                throw ValidationException::withMessages(['status' => "لا يمكن إيقاف الوكالة لوجود {$activeOrders} طلب نشط. قم بإنهاء الطلبات أولاً."]);
            }
        }

        $store->update(['status' => $data['status']]);
        $store->user->update(['is_active' => $data['status'] === Store::STATUS_ACTIVE]);

        $label = match ($data['status']) {
            'active' => 'تفعيل',
            'suspended' => 'إيقاف',
            default => 'تعليق',
        };
        $this->notifications->send(
            $store->user,
            'تحديث حالة حساب الوكالة',
            "تم {$label} حساب وكالة «{$store->name}» من قبل إدارة المنصة.",
            ['type' => 'store_status', 'status' => $data['status']],
            '/agency'
        );

        return $this->ok(new StoreResource($store->fresh(['user'])->loadCount(['products', 'orders'])), 'تم تحديث حالة الوكالة');
    }
}
