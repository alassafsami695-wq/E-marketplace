<?php

namespace App\Services;

use App\Models\Commission;
use App\Models\Coupon;
use App\Models\CouponUsage;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Models\ProductVariant;
use App\Models\Setting;
use App\Models\Store;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class OrderService
{
    public function __construct(
        private NotificationService $notifications,
        private WalletService $wallet,
        private EscrowService $escrow,
    ) {}

    /* =====================================================================
     |  إنشاء الطلب (مع التقسيم التلقائي والتأكيد المسبق من الوكالة)
     ===================================================================== */

    public function placeOrder(User $user, array $data): Order
    {
        return DB::transaction(function () use ($user, $data) {
            User::query()->lockForUpdate()->findOrFail($user->id);
            $key = $data['checkout_key'] ?? null;
            $fingerprint = $key ? hash('sha256', json_encode($data, JSON_THROW_ON_ERROR)) : null;
            if ($key && ($existing = Order::where('user_id', $user->id)->where('checkout_key', $key)->first())) {
                if ($existing->checkout_fingerprint !== $fingerprint) {
                    throw ValidationException::withMessages(['checkout_key' => 'تم استخدام معرّف الدفع لطلب مختلف.']);
                }

                return $existing;
            }

            $itemsInput = collect($data['items'] ?? []);
            if ($itemsInput->isEmpty()) {
                throw ValidationException::withMessages(['items' => 'سلة الطلبات فارغة.']);
            }

            $variantIds = $itemsInput->pluck('variant_id')->filter()->unique()->values();
            $variants = ProductVariant::with(['product.store', 'product.brand'])
                ->whereIn('id', $variantIds)->orderBy('id')->lockForUpdate()->get()->keyBy('id');

            $lines = [];
            foreach ($itemsInput as $row) {
                $qty = (int) ($row['quantity'] ?? 1);
                $variant = $variants->get($row['variant_id'] ?? 0);
                if (! $variant) {
                    throw ValidationException::withMessages(['items' => 'إحدى القطع المختارة غير موجودة.']);
                }
                $product = $variant->product;
                $store = $product?->store;

                if (! $product || $product->approval_status !== 'approved' || ! $product->is_active || ! $store || ! $store->isActive()) {
                    throw ValidationException::withMessages(['items' => 'القطعة «'.($product->name ?? '').'» غير متاحة للطلب حالياً.']);
                }
                if ($qty < 1) {
                    throw ValidationException::withMessages(['items' => 'الكمية المطلوبة غير صالحة.']);
                }
                if (! $variant->isPurchasable()) {
                    throw ValidationException::withMessages(['items' => "الخيار المختار من «{$product->name}» ({$variant->size} / {$variant->color}) غير متوفر حالياً."]);
                }
                if ($qty > $variant->stock_quantity) {
                    throw ValidationException::withMessages(['items' => "الكمية المطلوبة من «{$product->name}» تتجاوز المتوفر ({$variant->stock_quantity})."]);
                }

                $unit = round($variant->effectivePrice(), 2);
                $lines[] = [
                    'variant' => $variant,
                    'product' => $product,
                    'store' => $store,
                    'qty' => $qty,
                    'unit_price' => $unit,
                    'line_total' => round($unit * $qty, 2),
                ];
            }

            $subtotal = round(array_sum(array_column($lines, 'line_total')), 2);

            // ---- الكوبون ----
            $coupon = null;
            $discount = 0.0;
            $couponCode = isset($data['coupon_code']) ? trim((string) $data['coupon_code']) : '';
            if ($couponCode !== '') {
                $coupon = Coupon::whereRaw('UPPER(code) = ?', [Str::upper($couponCode)])->lockForUpdate()->first();
                if (! $coupon) {
                    throw ValidationException::withMessages(['coupon_code' => 'كود الخصم غير صحيح.']);
                }
                if (! $coupon->isCurrentlyActive()) {
                    throw ValidationException::withMessages(['coupon_code' => 'كود الخصم غير فعّال أو انتهت صلاحيته.']);
                }
                if ($subtotal < (float) $coupon->min_order_total) {
                    throw ValidationException::withMessages(['coupon_code' => 'الحد الأدنى لاستخدام الكوبون هو '.number_format((float) $coupon->min_order_total, 2).' ل.س.']);
                }
                $usedByUser = CouponUsage::where('coupon_id', $coupon->id)->where('user_id', $user->id)->count();
                if ($usedByUser >= $coupon->per_user_limit) {
                    throw ValidationException::withMessages(['coupon_code' => 'لقد استخدمت هذا الكوبون مسبقاً.']);
                }
                $discount = $this->calcDiscount($coupon, $subtotal);
            }

            // ---- الشحن ----
            $shippingFee = (float) Setting::get('shipping_fee', 25);
            $threshold = (float) Setting::get('free_shipping_threshold', 500);
            $shipping = ($subtotal - $discount) >= $threshold ? 0.0 : $shippingFee;

            // ---- تجميع القطع حسب الوكالة ----
            $groups = collect($lines)->groupBy(fn ($l) => $l['store']->id)->values();
            $isSplit = $groups->count() > 1;

            // توزيع الخصم تناسبياً على الوكالات
            $allocations = [];
            $allocated = 0.0;
            $runningSubtotal = 0.0;
            foreach ($groups as $i => $group) {
                $groupSubtotal = round(array_sum(array_column($group->all(), 'line_total')), 2);
                $runningSubtotal = round($runningSubtotal + $groupSubtotal, 2);
                $runningDiscount = $subtotal > 0 ? round($discount * ($runningSubtotal / $subtotal), 2) : 0.0;
                $share = round($runningDiscount - $allocated, 2);
                $allocated = $runningDiscount;
                $allocations[$i] = ['subtotal' => $groupSubtotal, 'discount' => max(0, $share)];
            }

            $shippingData = $data['shipping'];
            $paymentMethod = $data['payment_method'] ?? 'cod';
            $totalMinor = WalletService::minor(round($subtotal - $discount + $shipping, 2));
            $requestedWallet = isset($data['wallet_amount']) ? WalletService::minor($data['wallet_amount']) : $totalMinor;
            $walletMinor = empty($data['use_wallet']) ? 0 : min($totalMinor, $requestedWallet, $this->wallet->balance($user->id));
            $paymentStatus = $paymentMethod === 'card' || $walletMinor === $totalMinor ? 'paid' : 'unpaid';
            $baseNumber = $this->generateOrderNumber();

            $orderFields = [
                'user_id' => $user->id,
                'status' => Order::STATUS_PENDING_CONFIRMATION,
                'payment_method' => $paymentMethod,
                'payment_status' => $paymentStatus,
                'currency' => 'SYP',
                'coupon_id' => $coupon?->id,
                'coupon_code' => $coupon?->code,
                'shipping_name' => $shippingData['name'],
                'shipping_phone' => $shippingData['phone'],
                'shipping_city' => $shippingData['city'],
                'shipping_district' => $shippingData['district'] ?? null,
                'shipping_address' => $shippingData['address'],
                'notes' => $data['notes'] ?? null,
                'placed_at' => now(),
            ];

            if ($isSplit) {
                // الطلب الرئيسي (واجهة الزبون) + طلب فرعي لكل وكالة
                $master = Order::create(array_merge($orderFields, [
                    'order_number' => $baseNumber,
                    'is_master' => true,
                    'store_id' => null,
                    'items_subtotal' => $subtotal,
                    'discount_total' => $discount,
                    'shipping_total' => $shipping,
                    'total' => round($subtotal - $discount + $shipping, 2),
                    'commission_total' => 0,
                ]));
                $this->addHistory($master, Order::STATUS_PENDING_CONFIRMATION, 'تم إنشاء الطلب وتقسيمه تلقائياً على '.$groups->count().' وكالات (Split Order)', $user->id);

                $commissionTotal = 0.0;
                foreach ($groups as $i => $group) {
                    $child = $this->createAgencyOrder(
                        $user, $group->all(), $allocations[$i], $orderFields, $paymentStatus,
                        $master->id, $baseNumber.'-'.($i + 1), 0.0
                    );
                    $commissionTotal += (float) $child->commission_total;
                }
                $master->update(['commission_total' => round($commissionTotal, 2)]);
                $result = $master;
            } else {
                $result = $this->createAgencyOrder(
                    $user, $groups[0]->all(), $allocations[0], $orderFields, $paymentStatus,
                    null, $baseNumber, $shipping
                );
            }

            $result->forceFill([
                'checkout_key' => $key,
                'checkout_fingerprint' => $fingerprint,
                'wallet_paid' => $walletMinor / 100,
            ])->save();
            $this->wallet->post($user->id, "checkout:{$result->id}", 'checkout', -$walletMinor, $user->id);

            if (! empty($data['save_address'])) {
                $user->addresses()->create([
                    'label' => $data['address_label'] ?? 'المنزل',
                    'recipient_name' => $shippingData['name'],
                    'phone' => $shippingData['phone'],
                    'city' => $shippingData['city'],
                    'district' => $shippingData['district'] ?? null,
                    'street_address' => $shippingData['address'],
                    'is_default' => ! $user->addresses()->exists(),
                ]);
            }

            if ($coupon) {
                $coupon->increment('used_count');
                CouponUsage::create([
                    'coupon_id' => $coupon->id,
                    'user_id' => $user->id,
                    'order_id' => $result->id,
                    'amount' => $discount,
                ]);
            }

            DB::afterCommit(function () use ($result, $user) {
                $result->load('children.store.user', 'store.user');
                $agencyOrders = $result->is_master ? $result->children : collect([$result]);
                foreach ($agencyOrders as $agencyOrder) {
                    $store = $agencyOrder->store;
                    if ($store?->user) {
                        $count = $agencyOrder->items()->count();
                        $this->notifications->send(
                            $store->user,
                            'طلب جديد #'.$result->order_number,
                            "لديك طلب جديد يحتوي على {$count} قطعة. يرجى تأكيد توفرها في المحل بأسرع وقت.",
                            ['type' => 'new_order', 'order_id' => $agencyOrder->id, 'order_number' => $result->order_number],
                            '/agency/orders/'.$agencyOrder->id
                        );
                    }
                }
                $this->notifications->sendToAdmins(
                    'طلب جديد على المنصة',
                    'تم استلام طلب جديد #'.$result->order_number.' بقيمة '.number_format((float) $result->total, 2).' ل.س.',
                    ['type' => 'new_order', 'order_id' => $result->id, 'order_number' => $result->order_number],
                    '/admin/orders/'.$result->id
                );
                $this->notifications->send(
                    $user,
                    'تم استلام طلبك #'.$result->order_number,
                    'طلبك الآن «قيد التأكيد من الوكالة». سنبلغك فور تأكيد توفر القطع.',
                    ['type' => 'order_created', 'order_number' => $result->order_number],
                    '/account/orders/'.$result->order_number
                );

            });

            return $result;
        }, 3);
    }

    /**
     * إنشاء طلب خاص بوكالة واحدة (طلب مفرد أو طلب فرعي ضمن طلب مقسّم).
     */
    private function createAgencyOrder(
        User $user,
        array $lines,
        array $allocation,
        array $orderFields,
        string $paymentStatus,
        ?int $parentId,
        string $orderNumber,
        float $shipping,
    ): Order {
        /** @var Store $store */
        $store = $lines[0]['store'];
        $rate = (float) $store->commission_rate;
        $subtotal = (float) $allocation['subtotal'];
        $discount = (float) $allocation['discount'];
        $base = round($subtotal - $discount, 2);

        $order = Order::create(array_merge($orderFields, [
            'order_number' => $orderNumber,
            'parent_id' => $parentId,
            'store_id' => $store->id,
            'is_master' => false,
            'items_subtotal' => $subtotal,
            'discount_total' => $discount,
            'shipping_total' => $shipping,
            'total' => round($base + $shipping, 2),
            'commission_total' => 0,
            'payment_status' => $paymentStatus,
        ]));

        $commissionTotal = 0.0;
        $runningSubtotal = $allocatedDiscount = 0.0;
        foreach ($lines as $line) {
            $product = $line['product'];
            $variant = $line['variant'];
            $lineTotal = round((float) $line['line_total'], 2);
            $runningSubtotal = round($runningSubtotal + $lineTotal, 2);
            $runningDiscount = $subtotal > 0 ? round($discount * ($runningSubtotal / $subtotal), 2) : 0.0;
            $itemDiscount = round($runningDiscount - $allocatedDiscount, 2);
            $allocatedDiscount = $runningDiscount;
            $itemBase = round($lineTotal - $itemDiscount, 2);
            $commissionAmount = round($itemBase * $rate / 100, 2);
            $commissionTotal += $commissionAmount;

            $images = $product->images ?? [];
            OrderItem::create([
                'order_id' => $order->id,
                'product_id' => $product->id,
                'variant_id' => $variant->id,
                'store_id' => $store->id,
                'product_name' => $product->name,
                'product_slug' => $product->slug,
                'brand_name' => $product->brand?->name,
                'size' => $variant->size,
                'color' => $variant->color,
                'image' => $images[0] ?? null,
                'unit_price' => $line['unit_price'],
                'quantity' => $line['qty'],
                'line_total' => $lineTotal,
                'commission_rate' => $rate,
                'commission_amount' => $commissionAmount,
                'agency_earning' => round($itemBase - $commissionAmount, 2),
                'status' => 'pending',
            ]);
        }
        $commissionTotal = round($commissionTotal, 2);
        $order->update(['commission_total' => $commissionTotal]);

        // توثيق العمولة والمستحقات (معلقة حتى التسليم)
        Commission::create([
            'order_id' => $order->id,
            'store_id' => $store->id,
            'base_amount' => $base,
            'rate' => $rate,
            'amount' => $commissionTotal,
            'agency_amount' => round($base - $commissionTotal, 2),
            'status' => Commission::STATUS_PENDING,
        ]);

        $this->addHistory($order, Order::STATUS_PENDING_CONFIRMATION, 'بانتظار تأكيد الوكالة لتوفر القطع', $user->id);

        return $order;
    }

    /* =====================================================================
     |  تأكيد الوكالة لتوفر القطع
     ===================================================================== */

    public function confirmOrder(Order $order, User $actor): Order
    {
        $this->assertCanManage($order, $actor);

        if ($order->status !== Order::STATUS_PENDING_CONFIRMATION) {
            throw ValidationException::withMessages(['status' => 'لا يمكن تأكيد الطلب في حالته الحالية.']);
        }

        return DB::transaction(function () use ($order, $actor) {
            $order = $this->escrow->lockOrder($order);
            $order->load('items.variant', 'store', 'parent');
            $pending = $order->items->where('status', 'pending');
            if ($pending->isEmpty()) {
                throw ValidationException::withMessages(['status' => 'لا توجد قطع قيد التأكيد في هذا الطلب.']);
            }

            $variants = ProductVariant::whereIn('id', $pending->pluck('variant_id')->filter())
                ->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            foreach ($pending as $item) {
                $variant = $variants->get($item->variant_id);
                if (! $variant || ! $variant->isPurchasable() || $variant->stock_quantity < $item->quantity) {
                    throw ValidationException::withMessages([
                        'items' => "القطعة «{$item->product_name}» ({$item->size} / {$item->color}) لم تعد متوفرة بالكمية المطلوبة. يرجى رفض القطعة أو تحديث المخزون أولاً.",
                    ]);
                }
            }

            foreach ($pending as $item) {
                $item->update(['status' => 'confirmed']);
                $item->variant->decrement('stock_quantity', $item->quantity);
            }

            $order->update(['status' => Order::STATUS_CONFIRMED, 'confirmed_at' => now()]);
            $this->addHistory($order, Order::STATUS_CONFIRMED, 'تم تأكيد توفر جميع القطع من قبل الوكالة', $actor->id);

            if ($order->parent_id) {
                $this->syncMaster($order->parent);
            }

            $customerOrder = $order->parent ?? $order;
            $this->notifications->send(
                $order->user ?? User::find($order->user_id),
                'تم تأكيد توفر طلبك #'.$customerOrder->order_number,
                'أكدت الوكالة توفر القطع. طلبك الآن «قيد التجهيز» لدى الوكالة.',
                ['type' => 'order_confirmed', 'order_number' => $customerOrder->order_number],
                '/account/orders/'.$customerOrder->order_number
            );

            return $order->fresh(['items', 'histories', 'store', 'commission', 'parent']);
        });
    }

    /* =====================================================================
     |  رفض قطعة غير متوفرة من الوكالة
     ===================================================================== */

    public function rejectItem(Order $order, OrderItem $item, string $reason, User $actor): Order
    {
        $this->assertCanManage($order, $actor);
        if ($item->order_id !== $order->id) {
            abort(404);
        }
        if ($order->status !== Order::STATUS_PENDING_CONFIRMATION || $item->status !== 'pending') {
            throw ValidationException::withMessages(['status' => 'يمكن رفض القطع فقط وهي قيد التأكيد.']);
        }

        return DB::transaction(function () use ($order, $item, $reason, $actor) {
            $order = $this->escrow->lockOrder($order);
            $item->refresh();
            if ($order->status !== Order::STATUS_PENDING_CONFIRMATION || $item->status !== 'pending') {
                throw ValidationException::withMessages(['status' => 'يمكن رفض القطع فقط وهي قيد التأكيد.']);
            }
            $checkout = $order->parent ?? $order;
            $previousTotal = (float) $checkout->total;
            $previouslyPaid = $checkout->payment_status === 'paid';
            $order->load('items.variant', 'store', 'parent', 'commission');
            $item->update(['status' => 'rejected', 'rejection_reason' => $reason]);

            $remaining = $order->items()->whereIn('status', ['pending', 'confirmed'])->get();

            if ($remaining->isEmpty()) {
                $order->update([
                    'status' => Order::STATUS_CANCELLED,
                    'cancelled_at' => now(),
                    'cancel_reason' => 'رفضت الوكالة جميع القطع: '.$reason,
                    'items_subtotal' => 0, 'discount_total' => 0, 'total' => 0, 'commission_total' => 0,
                ]);
                $order->commission?->update([
                    'status' => Commission::STATUS_CANCELLED,
                    'base_amount' => 0, 'amount' => 0, 'agency_amount' => 0,
                ]);
                $this->addHistory($order, Order::STATUS_CANCELLED, 'تم إلغاء الطلب لعدم توفر القطع: '.$reason, $actor->id);
            } else {
                $this->recalculateAgencyOrder($order);
                $this->addHistory($order, Order::STATUS_PENDING_CONFIRMATION, "تم رفض القطعة «{$item->product_name}» ({$item->size} / {$item->color}): {$reason}", $actor->id);
            }

            if ($order->parent_id) {
                $this->syncMaster($order->parent);
            }

            $customerOrder = ($order->parent ?? $order)->refresh();
            $this->wallet->reconcileCheckout($customerOrder, $actor->id, $previousTotal, $previouslyPaid);
            $this->notifications->send(
                $order->user ?? User::find($order->user_id),
                'تحديث على طلبك #'.$customerOrder->order_number,
                "نعتذر، القطعة «{$item->product_name}» ({$item->size} / {$item->color}) غير متوفرة لدى الوكالة وتم خصمها من الطلب. تم تحديث إجمالي طلبك تلقائياً.",
                ['type' => 'order_item_rejected', 'order_number' => $customerOrder->order_number],
                '/account/orders/'.$customerOrder->order_number
            );

            return $order->fresh(['items', 'histories', 'store', 'commission', 'parent']);
        });
    }

    /* =====================================================================
     |  نقل حالة الطلب (تجهيز، نقطة فرز، شحن، تسليم، إلغاء)
     ===================================================================== */

    public function transition(Order $order, string $to, User $actor, array $opts = []): Order
    {
        return DB::transaction(function () use ($order, $to, $actor, $opts) {
            $order = $this->escrow->lockOrder($order);
            $checkout = $order->parent ?? $order;
            $previousTotal = (float) $checkout->total;
            $previouslyPaid = $checkout->payment_status === 'paid';
            $result = $this->transitionLocked($order, $to, $actor, $opts);
            if ($to === Order::STATUS_CANCELLED) {
                $this->wallet->reconcileCheckout($checkout->refresh(), $actor->id, $previousTotal, $previouslyPaid);
            }

            return $result->refresh();
        }, 3);
    }

    private function transitionLocked(Order $order, string $to, User $actor, array $opts): Order
    {
        // الطلب الرئيسي المقسّم: نطبّق الانتقال على الطلبات الفرعية ثم نزامن
        if ($order->is_master && $order->children()->exists()) {
            // الزبون صاحب الطلب يمكنه إلغاء الطلب الرئيسي قبل تأكيد الوكالات فقط
            if ($actor->isCustomer()) {
                if ($order->user_id !== $actor->id) {
                    abort(403, 'غير مصرح لك بإدارة هذا الطلب.');
                }
                if ($to !== Order::STATUS_CANCELLED || $order->status !== Order::STATUS_PENDING_CONFIRMATION) {
                    throw ValidationException::withMessages(['status' => 'لا يمكن إلغاء الطلب بعد تأكيد الوكالة. يمكنك طلب الاستبدال أو الإرجاع بعد الاستلام.']);
                }

                return DB::transaction(function () use ($order, $actor) {
                    $reason = 'تم الإلغاء بناءً على طلب الزبون قبل تأكيد الوكالة';
                    foreach ($order->children()->where('status', '!=', Order::STATUS_CANCELLED)->get() as $child) {
                        if ($child->status === Order::STATUS_PENDING_CONFIRMATION) {
                            $this->cancelAgencyOrder($child, $actor, $reason);
                        }
                    }
                    $this->syncMaster($order);

                    return $order->fresh(['children.items', 'items', 'histories']);
                });
            }
            if (! $actor->isAdmin()) {
                abort(403, 'إدارة الطلب الرئيسي متاحة للإدارة فقط.');
            }

            return DB::transaction(function () use ($order, $to, $actor, $opts) {
                $children = $order->children()->where('status', '!=', Order::STATUS_CANCELLED)->get();
                $targetIdx = Order::progressIndex($to);
                foreach ($children as $child) {
                    if ($to === 'confirmed') {
                        if ($child->status === Order::STATUS_PENDING_CONFIRMATION) {
                            $this->confirmOrder($child, $actor);
                        }

                        continue;
                    }
                    if ($to === Order::STATUS_CANCELLED) {
                        if ($child->status === Order::STATUS_DELIVERED) {
                            throw ValidationException::withMessages(['status' => 'لا يمكن إلغاء الطلب لوجود قطع مُسلَّمة بالفعل.']);
                        }
                        $this->cancelAgencyOrder($child, $actor, $opts['cancel_reason'] ?? $opts['note'] ?? 'تم إلغاء الطلب');

                        continue;
                    }
                    // تخطي الطلبات الفرعية التي وصلت بالفعل لهذه المرحلة أو تجاوزتها
                    if (Order::progressIndex($child->status) >= $targetIdx) {
                        continue;
                    }
                    $this->applyTransition($child, $to, $actor, $opts);
                }
                $this->syncMaster($order);

                return $order->fresh(['children.items', 'items', 'histories']);
            });
        }

        return DB::transaction(function () use ($order, $to, $actor, $opts) {
            $result = $this->applyTransition($order, $to, $actor, $opts);
            if ($order->parent_id) {
                $this->syncMaster($order->parent);
            }

            return $result;
        });
    }

    private function applyTransition(Order $order, string $to, User $actor, array $opts): Order
    {
        $isCustomerCancel = $to === Order::STATUS_CANCELLED && $actor->isCustomer() && $order->user_id === $actor->id;
        if (! $isCustomerCancel) {
            $this->assertCanManage($order, $actor, in_array($to, ['shipped', 'delivered'], true));
        }
        $from = $order->status;
        $note = $opts['note'] ?? null;

        if ($from === $to) {
            return $order;
        }
        if (in_array($from, [Order::STATUS_DELIVERED, Order::STATUS_CANCELLED], true)) {
            throw ValidationException::withMessages(['status' => 'لا يمكن تعديل حالة طلب مُسلَّم أو ملغي.']);
        }

        if ($to === Order::STATUS_CANCELLED) {
            if ($isCustomerCancel && $from !== Order::STATUS_PENDING_CONFIRMATION) {
                throw ValidationException::withMessages(['status' => 'لا يمكن إلغاء الطلب بعد تأكيد الوكالة.']);
            }

            return $this->cancelAgencyOrder($order, $actor, $opts['cancel_reason'] ?? $note ?? 'تم إلغاء الطلب');
        }

        if ($to === Order::STATUS_CONFIRMED) {
            return $this->confirmOrder($order, $actor);
        }

        $allowed = match ($to) {
            Order::STATUS_PREPARING => $from === Order::STATUS_CONFIRMED,
            Order::STATUS_AT_SORTING => $from === Order::STATUS_PREPARING,
            Order::STATUS_SHIPPED => $actor->isAdmin() && $from === Order::STATUS_AT_SORTING,
            Order::STATUS_DELIVERED => $actor->isAdmin() && $from === Order::STATUS_SHIPPED,
            default => false,
        };
        if (! $allowed) {
            throw ValidationException::withMessages(['status' => 'انتقال الحالة غير مسموح من «'.$order->statusLabel().'» إلى «'.(Order::STATUS_LABELS[$to] ?? $to).'».']);
        }

        $attrs = ['status' => $to];
        $defaultNote = match ($to) {
            Order::STATUS_PREPARING => 'بدأت الوكالة بتجهيز القطع',
            Order::STATUS_AT_SORTING => 'تم تجميع القطع وتسليمها إلى نقطة الفرز لتوحيد الشحنة',
            Order::STATUS_SHIPPED => 'تم شحن الطرد من نقطة الفرز إلى عنوان الزبون',
            Order::STATUS_DELIVERED => 'تم تسليم الطلب للزبون بنجاح',
            default => null,
        };

        if ($to === Order::STATUS_SHIPPED) {
            $attrs['shipped_at'] = now();
        }
        if ($to === Order::STATUS_DELIVERED) {
            $attrs['delivered_at'] = now();
            if ($order->payment_method === 'cod') {
                $attrs['payment_status'] = 'paid';
            }
            $order->inspection_ends_at = now()->addDays(EscrowService::INSPECTION_DAYS);
        }

        $order->update($attrs);
        $this->addHistory($order, $to, $note ?: $defaultNote, $actor->id);

        $customerOrder = $order->parent ?? $order;
        $customer = $order->user ?? User::find($order->user_id);

        if ($to === Order::STATUS_SHIPPED) {
            $this->notifications->send($customer, 'طلبك #'.$customerOrder->order_number.' في الطريق إليك',
                'تم شحن طردك من نقطة الفرز وسيصلك خلال 1-3 أيام عمل.',
                ['type' => 'order_shipped', 'order_number' => $customerOrder->order_number],
                '/account/orders/'.$customerOrder->order_number);
        }
        if ($to === Order::STATUS_DELIVERED) {
            $this->notifications->send($customer, 'تم تسليم طلبك #'.$customerOrder->order_number,
                'نتمنى أن تنال القطع إعجابك. يمكنك طلب استبدال المقاس خلال 3 أيام من صفحة الطلب.',
                ['type' => 'order_delivered', 'order_number' => $customerOrder->order_number],
                '/account/orders/'.$customerOrder->order_number);
        }

        return $order->fresh(['items', 'histories', 'store', 'commission']);
    }

    private function cancelAgencyOrder(Order $order, User $actor, string $reason): Order
    {
        $order->load('items.variant', 'commission');

        foreach ($order->items as $item) {
            if ($item->status === 'confirmed' && $item->variant) {
                $item->variant->increment('stock_quantity', $item->quantity);
            }
            if (in_array($item->status, ['pending', 'confirmed'], true)) {
                $item->update(['status' => 'cancelled']);
            }
        }

        $attrs = [
            'status' => Order::STATUS_CANCELLED,
            'cancelled_at' => now(),
            'cancel_reason' => $reason,
        ];
        if ($order->payment_status === 'paid') {
            $attrs['payment_status'] = 'refunded';
        }
        $order->update($attrs);
        $order->commission?->update(['status' => Commission::STATUS_CANCELLED]);
        $this->addHistory($order, Order::STATUS_CANCELLED, $reason, $actor->id);

        $customerOrder = $order->parent ?? $order;
        $this->notifications->send(
            $order->user ?? User::find($order->user_id),
            'تم إلغاء طلبك #'.$customerOrder->order_number,
            'تم إلغاء الطلب: '.$reason.($order->payment_status === 'refunded' ? ' وسيتم رد المبلغ المدفوع خلال أيام عمل قليلة.' : ''),
            ['type' => 'order_cancelled', 'order_number' => $customerOrder->order_number],
            '/account/orders/'.$customerOrder->order_number
        );

        return $order->fresh(['items', 'histories', 'store', 'commission']);
    }

    /**
     * إلغاء الطلب من قبل الزبون: مسموح فقط قبل تأكيد الوكالة (لم يُسحب المبلغ ولم يُرسل مندوب).
     */
    public function cancelByCustomer(Order $order, User $user): Order
    {
        if ($order->user_id !== $user->id) {
            abort(403);
        }
        if ($order->status !== Order::STATUS_PENDING_CONFIRMATION) {
            throw ValidationException::withMessages(['status' => 'لا يمكن إلغاء الطلب بعد تأكيد الوكالة. يمكنك طلب الاستبدال أو الإرجاع بعد الاستلام.']);
        }

        return $this->transition($order, Order::STATUS_CANCELLED, $user, ['cancel_reason' => 'تم الإلغاء بناءً على طلب الزبون قبل تأكيد الوكالة']);
    }

    /* =====================================================================
     |  إعادة الحسابات والمزامنة
     ===================================================================== */

    /**
     * إعادة حساب إجماليات طلب الوكالة بعد رفض بعض القطع.
     */
    public function recalculateAgencyOrder(Order $order): void
    {
        $order->load('items', 'store', 'commission');
        $remaining = $order->items->whereIn('status', ['pending', 'confirmed']);

        $oldSubtotal = (float) $order->items_subtotal;
        $ratio = $oldSubtotal > 0 ? min(1, (float) $order->discount_total / $oldSubtotal) : 0.0;

        $subtotal = round((float) $remaining->sum(fn ($i) => (float) $i->line_total), 2);
        $discount = round($subtotal * $ratio, 2);
        $base = round($subtotal - $discount, 2);

        $rate = (float) ($order->store->commission_rate ?? 0);
        $commission = 0.0;
        $runningSubtotal = $allocatedDiscount = 0.0;
        foreach ($remaining as $item) {
            $lineTotal = (float) $item->line_total;
            $runningSubtotal = round($runningSubtotal + $lineTotal, 2);
            $runningDiscount = $subtotal > 0 ? round($discount * ($runningSubtotal / $subtotal), 2) : 0.0;
            $itemDiscount = round($runningDiscount - $allocatedDiscount, 2);
            $allocatedDiscount = $runningDiscount;
            $itemBase = round($lineTotal - $itemDiscount, 2);
            $itemCommission = round($itemBase * $rate / 100, 2);
            $commission += $itemCommission;
            $item->update([
                'commission_rate' => $rate,
                'commission_amount' => $itemCommission,
                'agency_earning' => round($itemBase - $itemCommission, 2),
            ]);
        }
        $commission = round($commission, 2);

        $order->update([
            'items_subtotal' => $subtotal,
            'discount_total' => $discount,
            'total' => round($base + (float) $order->shipping_total, 2),
            'commission_total' => $commission,
        ]);

        if ($order->commission) {
            $order->commission->update([
                'base_amount' => $base,
                'rate' => $rate,
                'amount' => $commission,
                'agency_amount' => round($base - $commission, 2),
            ]);
        }
    }

    /**
     * مزامنة الطلب الرئيسي (المقسّم) مع حالته الفرعية: الحالة، الإجماليات، الدفع.
     */
    public function syncMaster(?Order $master): void
    {
        if (! $master || ! $master->is_master) {
            return;
        }
        $children = $master->children()->get();
        $active = $children->where('status', '!=', Order::STATUS_CANCELLED);

        $itemsSubtotal = round((float) $active->sum(fn ($c) => (float) $c->items_subtotal), 2);
        $discount = round((float) $active->sum(fn ($c) => (float) $c->discount_total), 2);
        $commission = round((float) $active->sum(fn ($c) => (float) $c->commission_total), 2);
        $shipping = (float) $master->shipping_total;
        $total = round($itemsSubtotal - $discount + $shipping, 2);

        $oldStatus = $master->status;
        if ($active->isEmpty()) {
            $newStatus = Order::STATUS_CANCELLED;
        } else {
            $min = collect($active)
                ->map(fn ($c) => Order::progressIndex($c->status))
                ->filter(fn ($i) => $i >= 0)
                ->min();
            $newStatus = $min === null ? $master->status : Order::PROGRESS_STEPS[$min];
        }

        $attrs = [
            'items_subtotal' => $itemsSubtotal,
            'discount_total' => $discount,
            'commission_total' => $commission,
            'total' => $total,
            'status' => $newStatus,
        ];
        if ($newStatus === Order::STATUS_CANCELLED && ! $master->cancelled_at) {
            $attrs['cancelled_at'] = now();
            if ($master->payment_status === 'paid') {
                $attrs['payment_status'] = 'refunded';
            }
        }
        if ($newStatus === Order::STATUS_DELIVERED && ! $master->delivered_at) {
            $attrs['delivered_at'] = now();
            if ($master->payment_method === 'cod') {
                $attrs['payment_status'] = 'paid';
            }
        }
        $master->update($attrs);

        if ($oldStatus !== $newStatus) {
            $this->addHistory($master, $newStatus, 'تحديث تلقائي لحالة الطلب الرئيسي بناءً على طلبات الوكالات', null);
            if ($newStatus === Order::STATUS_DELIVERED) {
                $this->notifications->send(
                    $master->user ?? User::find($master->user_id),
                    'تم تسليم طلبك #'.$master->order_number,
                    'تم تسليم جميع قطع طلبك بنجاح. نتمنى لك تجربة تسوق رائعة.',
                    ['type' => 'order_delivered', 'order_number' => $master->order_number],
                    '/account/orders/'.$master->order_number
                );
            }
        }
    }

    /* =====================================================================
     |  الكوبونات
     ===================================================================== */

    public function calcDiscount(Coupon $coupon, float $subtotal): float
    {
        if ($coupon->type === 'percent') {
            $discount = $subtotal * ((float) $coupon->value / 100);
            if ($coupon->max_discount !== null) {
                $discount = min($discount, (float) $coupon->max_discount);
            }
        } else {
            $discount = (float) $coupon->value;
        }

        return round(max(0, min($discount, $subtotal)), 2);
    }

    public function previewCoupon(?User $user, string $code, float $subtotal): array
    {
        $coupon = Coupon::whereRaw('UPPER(code) = ?', [Str::upper(trim($code))])->first();
        if (! $coupon || ! $coupon->isCurrentlyActive()) {
            return ['valid' => false, 'discount' => 0, 'message' => 'كود الخصم غير صحيح أو غير فعّال.'];
        }
        if ($subtotal < (float) $coupon->min_order_total) {
            return ['valid' => false, 'discount' => 0, 'message' => 'الحد الأدنى لاستخدام الكوبون هو '.number_format((float) $coupon->min_order_total, 2).' ل.س.'];
        }
        if ($user) {
            $used = CouponUsage::where('coupon_id', $coupon->id)->where('user_id', $user->id)->count();
            if ($used >= $coupon->per_user_limit) {
                return ['valid' => false, 'discount' => 0, 'message' => 'لقد استخدمت هذا الكوبون مسبقاً.'];
            }
        }
        $discount = $this->calcDiscount($coupon, $subtotal);

        return [
            'valid' => true,
            'discount' => $discount,
            'message' => 'تم تطبيق الكوبون: خصم '.number_format($discount, 2).' ل.س.',
            'coupon' => [
                'code' => $coupon->code,
                'type' => $coupon->type,
                'value' => (float) $coupon->value,
                'description' => $coupon->description,
            ],
        ];
    }

    /* =====================================================================
     |  أدوات مساعدة
     ===================================================================== */

    public function addHistory(Order $order, string $status, ?string $note, ?int $userId): void
    {
        AuditService::record($userId, 'order.status', $order->id, ['status' => $status]);
        OrderStatusHistory::create([
            'order_id' => $order->id,
            'status' => $status,
            'note' => $note,
            'changed_by' => $userId,
            'created_at' => now(),
        ]);
    }

    private function assertCanManage(Order $order, User $actor, bool $adminOnly = false): void
    {
        if ($actor->isAdmin()) {
            return;
        }
        if (! $adminOnly && $actor->isAgency() && $actor->store && $order->store_id === $actor->store->id && $actor->store->isActive()) {
            return;
        }
        abort(403, 'غير مصرح لك بإدارة هذا الطلب.');
    }

    private function generateOrderNumber(): string
    {
        do {
            $number = 'FS-'.now()->format('ymd').'-'.strtoupper(Str::random(4));
        } while (Order::where('order_number', $number)->exists());

        return $number;
    }
}
