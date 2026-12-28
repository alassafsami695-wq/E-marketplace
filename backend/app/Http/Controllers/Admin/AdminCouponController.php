<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\CouponResource;
use App\Models\Coupon;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminCouponController extends Controller
{
    public function index(Request $request)
    {
        $query = Coupon::query();
        if ($request->filled('q')) {
            $query->where('code', 'like', '%'.trim((string) $request->input('q')).'%');
        }
        $paginator = $query->latest()->paginate(min(50, max(1, (int) $request->input('per_page', 12))));

        return $this->paginated($paginator, CouponResource::class);
    }

    public function store(Request $request)
    {
        $data = $this->validated($request);
        $data['code'] = Str::upper(trim($data['code']));
        $data['is_active'] = $data['is_active'] ?? true;
        $data['per_user_limit'] = $data['per_user_limit'] ?? 1;

        $coupon = Coupon::create($data);

        return $this->ok(new CouponResource($coupon), 'تم إنشاء الكوبون بنجاح', 201);
    }

    public function update(Request $request, int $id)
    {
        $coupon = Coupon::findOrFail($id);
        $data = $this->validated($request, $coupon->id);
        $data['code'] = Str::upper(trim($data['code']));

        $coupon->update($data);

        return $this->ok(new CouponResource($coupon->fresh()), 'تم تحديث الكوبون بنجاح');
    }

    public function destroy(int $id)
    {
        $coupon = Coupon::findOrFail($id);
        $coupon->delete();

        return $this->ok(null, 'تم حذف الكوبون');
    }

    private function validated(Request $request, ?int $ignoreId = null): array
    {
        return $request->validate([
            'code' => ['required', 'string', 'max:40', Rule::unique('coupons', 'code')->ignore($ignoreId)],
            'description' => ['nullable', 'string', 'max:200'],
            'type' => ['required', 'in:fixed,percent'],
            'value' => ['required', 'numeric', 'min:0.01', 'max:100000'],
            'min_order_total' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'max_discount' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'usage_limit' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'per_user_limit' => ['nullable', 'integer', 'min:1', 'max:1000'],
            'starts_at' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'is_active' => ['nullable', 'boolean'],
        ]);
    }
}
