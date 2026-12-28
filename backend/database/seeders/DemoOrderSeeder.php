<?php

namespace Database\Seeders;

use App\Models\Commission;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ReturnRequest;
use App\Models\Store;
use App\Models\User;
use App\Services\OrderService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

class DemoOrderSeeder extends Seeder
{
    public function run(): void
    {
        /** @var OrderService $service */
        $service = app(OrderService::class);

        $admin = User::where('email', 'admin@fashionsouk.sy')->firstOrFail();
        $c1 = User::where('email', 'customer@fashionsouk.sy')->firstOrFail();
        $c2 = User::where('email', 'sara@fashionsouk.sy')->firstOrFail();
        $agency0 = User::where('email', 'agency1@fashionsouk.sy')->firstOrFail();
        $agency3 = User::where('email', 'agency4@fashionsouk.sy')->firstOrFail();

        // لا نكرر الطلبات التجريبية إذا كانت موجودة مسبقاً
        if (Order::query()->where('notes', 'يرجى التواصل قبل التوصيل.')->exists()) {
            return;
        }

        try {
            /* ---------- طلب 1: مفرد، مُسلَّم، مدفوع، مع كوبون WELCOME10 ---------- */
            Carbon::setTestNow(now()->subDays(6)->setTime(11, 30));
            $orderA = $service->placeOrder($c1, [
                'items' => [
                    ['variant_id' => $this->variantId('sneaker-440-white', '42', 'أبيض'), 'quantity' => 1],
                    ['variant_id' => $this->variantId('bag-casa-camel', 'مقاس واحد', 'جملي'), 'quantity' => 1],
                ],
                'coupon_code' => 'WELCOME10',
                'payment_method' => 'cod',
                'shipping' => $this->addressOf($c1),
                'notes' => 'يرجى التواصل قبل التوصيل.',
            ]);
            $service->confirmOrder($orderA, $agency0);
            Carbon::setTestNow(now()->subDays(5)->setTime(9, 15));
            $service->transition($orderA->fresh(), Order::STATUS_PREPARING, $agency0);
            $service->transition($orderA->fresh(), Order::STATUS_AT_SORTING, $agency0);
            Carbon::setTestNow(now()->subDays(4)->setTime(16, 0));
            $service->transition($orderA->fresh(), Order::STATUS_SHIPPED, $admin);
            Carbon::setTestNow(now()->subDays(3)->setTime(13, 20));
            $service->transition($orderA->fresh(), Order::STATUS_DELIVERED, $admin);

            /* ---------- طلب 2: مقسّم على وكالتين قيد التنفيذ ---------- */
            Carbon::setTestNow(now()->subDay()->setTime(14, 5));
            $orderB = $service->placeOrder($c1, [
                'items' => [
                    ['variant_id' => $this->variantId('sneaker-diado-pink', '38', 'وردي'), 'quantity' => 1],
                    ['variant_id' => $this->variantId('necklace-aurora-gold', 'مقاس واحد', 'ذهبي'), 'quantity' => 2],
                    ['variant_id' => $this->variantId('set-aurora-casual', 'M', 'بيج'), 'quantity' => 1],
                ],
                'payment_method' => 'card',
                'shipping' => $this->addressOf($c1),
            ]);
            $childrenB = $orderB->children()->orderBy('id')->get();
            foreach ($childrenB as $child) {
                $service->confirmOrder($child->fresh(), $child->store->user);
            }
            $first = $childrenB->first();
            $second = $childrenB->last();
            $service->transition($first->fresh(), Order::STATUS_PREPARING, $first->store->user);
            $service->transition($first->fresh(), Order::STATUS_AT_SORTING, $first->store->user);
            $service->transition($second->fresh(), Order::STATUS_PREPARING, $second->store->user);

            /* ---------- طلب 3: مُسلَّم + طلب استبدال ---------- */
            Carbon::setTestNow(now()->subDays(2)->setTime(10, 40));
            $orderC = $service->placeOrder($c2, [
                'items' => [
                    ['variant_id' => $this->variantId('abaya-nawar-embroidered', '54', 'أسود'), 'quantity' => 1],
                    ['variant_id' => $this->variantId('scarf-ella-silk', 'مقاس واحد', 'بيج'), 'quantity' => 1],
                ],
                'payment_method' => 'card',
                'shipping' => $this->addressOf($c2),
            ]);
            $service->confirmOrder($orderC, $agency3);
            Carbon::setTestNow(now()->subDays(2)->setTime(15, 0));
            $service->transition($orderC->fresh(), Order::STATUS_PREPARING, $agency3);
            $service->transition($orderC->fresh(), Order::STATUS_AT_SORTING, $agency3);
            Carbon::setTestNow(now()->subDay()->setTime(9, 0));
            $service->transition($orderC->fresh(), Order::STATUS_SHIPPED, $admin);
            Carbon::setTestNow(now()->subDay()->setTime(12, 30));
            $service->transition($orderC->fresh(), Order::STATUS_DELIVERED, $admin);

            $abayaItem = $orderC->fresh()->items()->where('product_name', 'like', '%عباية نوار%')->first();
            if ($abayaItem) {
                ReturnRequest::create([
                    'reference' => 'RT-'.now()->format('ymd').'-DEMO',
                    'order_id' => $orderC->id,
                    'order_item_id' => $abayaItem->id,
                    'user_id' => $c2->id,
                    'store_id' => $abayaItem->store_id,
                    'type' => 'exchange',
                    'reason' => 'المقاس 54 واسع قليلاً، أفضّل استبداله بمقاس 52.',
                    'requested_size' => '52',
                    'status' => 'requested',
                    'timeline' => [[
                        'status' => 'requested',
                        'note' => 'تم تقديم طلب استبدال المقاس من الزبون',
                        'at' => now()->toIso8601String(),
                        'by' => $c2->name,
                    ]],
                ]);
            }

            /* ---------- طلب 4: مقسّم بانتظار تأكيد الوكالتين ---------- */
            Carbon::setTestNow(now()->subHours(3));
            $service->placeOrder($c2, [
                'items' => [
                    ['variant_id' => $this->variantId('sneaker-440-black', '42', 'أسود'), 'quantity' => 1],
                    ['variant_id' => $this->variantId('bag-casa-cross', 'مقاس واحد', 'أخضر زيتي'), 'quantity' => 1],
                    ['variant_id' => $this->variantId('gown-lumiere-black', 'M', 'أسود'), 'quantity' => 1],
                ],
                'coupon_code' => 'FIRST50',
                'payment_method' => 'cod',
                'shipping' => $this->addressOf($c2),
            ]);

            /* ---------- طلب 5: ملغي من الزبون قبل التأكيد ---------- */
            Carbon::setTestNow(now()->subHours(5));
            $orderE = $service->placeOrder($c1, [
                'items' => [
                    ['variant_id' => $this->variantId('sneaker-diado-white', '43', 'أبيض/أزرق'), 'quantity' => 1],
                ],
                'payment_method' => 'cod',
                'shipping' => $this->addressOf($c1),
            ]);
            Carbon::setTestNow(now()->subHours(4)->subMinutes(20));
            $service->cancelByCustomer($orderE->fresh(), $c1);

            Carbon::setTestNow();

            $this->createPayout(Store::where('slug', 'agency-440')->firstOrFail(), $admin, 'تحويل مستحقات الطلب المُسلَّم FS عبر تحويل بنكي محلي');
        } finally {
            Carbon::setTestNow();
        }
    }

    private function variantId(string $productKey, string $size, ?string $color = null): int
    {
        $product = Product::where('slug', $productKey)->firstOrFail();
        $q = $product->variants();
        if ($color !== null) {
            $v = (clone $q)->where('size', $size)->where('color', $color)->first();
            if ($v) {
                return $v->id;
            }
        }

        return $q->where('size', $size)->firstOrFail()->id;
    }

    private function addressOf(User $user): array
    {
        $a = $user->addresses()->where('is_default', true)->first() ?? $user->addresses()->firstOrFail();

        return [
            'name' => $a->recipient_name,
            'phone' => $a->phone,
            'city' => $a->city,
            'district' => $a->district,
            'address' => $a->street_address.($a->building_details ? ' - '.$a->building_details : ''),
        ];
    }

    private function createPayout(Store $store, User $admin, string $notes): void
    {
        $commissions = Commission::where('store_id', $store->id)->where('status', Commission::STATUS_CONFIRMED)->get();
        if ($commissions->isEmpty()) {
            return;
        }
        $amount = round((float) $commissions->sum('agency_amount'), 2);
        $payment = Payment::create([
            'store_id' => $store->id,
            'reference' => 'PAY-'.now()->format('ymd').'-'.strtoupper(Str::random(4)),
            'amount' => $amount,
            'commissions_count' => $commissions->count(),
            'period_from' => now()->subDays(10)->toDateString(),
            'period_to' => now()->toDateString(),
            'method' => 'bank_transfer',
            'status' => 'paid',
            'notes' => $notes,
            'paid_at' => now()->subDays(1),
            'created_by' => $admin->id,
        ]);
        Commission::whereIn('id', $commissions->pluck('id'))->update([
            'status' => Commission::STATUS_SETTLED,
            'payment_id' => $payment->id,
        ]);
    }
}
