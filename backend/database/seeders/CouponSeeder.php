<?php

namespace Database\Seeders;

use App\Models\Coupon;
use Illuminate\Database\Seeder;

class CouponSeeder extends Seeder
{
    public function run(): void
    {
        $coupons = [
            ['code' => 'WELCOME10', 'description' => 'خصم 10% للطلب الأول (بحد أقصى 3,000 ل.س)', 'type' => 'percent', 'value' => 10, 'min_order_total' => 3000, 'max_discount' => 3000, 'usage_limit' => 500, 'per_user_limit' => 1, 'is_active' => true],
            ['code' => 'FIRST50', 'description' => 'خصم 1,500 ل.س على الطلبات فوق 9,000 ل.س', 'type' => 'fixed', 'value' => 1500, 'min_order_total' => 9000, 'max_discount' => null, 'usage_limit' => 200, 'per_user_limit' => 1, 'is_active' => true],
            ['code' => 'DIADORA15', 'description' => 'خصم 15% على تشكيلات ديادورة (بحد أقصى 4,500 ل.س)', 'type' => 'percent', 'value' => 15, 'min_order_total' => 7500, 'max_discount' => 4500, 'usage_limit' => 100, 'per_user_limit' => 2, 'is_active' => true],
            ['code' => 'RAMADAN20', 'description' => 'كوبون منتهي الصلاحية (للعرض فقط)', 'type' => 'percent', 'value' => 20, 'min_order_total' => 6000, 'max_discount' => 6000, 'usage_limit' => 100, 'per_user_limit' => 1, 'is_active' => true, 'starts_at' => now()->subMonths(3), 'expires_at' => now()->subMonth()],
        ];

        foreach ($coupons as $coupon) {
            Coupon::updateOrCreate(['code' => $coupon['code']], $coupon);
        }
    }
}
