<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Setting;
use App\Models\Store;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MarketplaceProtectionTest extends TestCase
{
    use RefreshDatabase;

    private User $buyer;

    private User $admin;

    private User $seller;

    private Store $store;

    private ProductVariant $variant;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        config(['services.fcm.project_id' => null]);
        $this->buyer = User::factory()->create(['role' => User::ROLE_CUSTOMER, 'is_active' => true]);
        $this->admin = User::factory()->create(['role' => User::ROLE_ADMIN, 'is_active' => true]);
        $this->seller = User::factory()->create(['role' => User::ROLE_AGENCY, 'is_active' => true]);
        $this->store = Store::create([
            'user_id' => $this->seller->id, 'slug' => 'test-store', 'name' => 'Test Store',
            'commission_rate' => 10, 'status' => Store::STATUS_ACTIVE,
        ]);
        $category = Category::create(['name' => 'Shoes', 'slug' => 'shoes']);
        $product = Product::create([
            'store_id' => $this->store->id, 'category_id' => $category->id,
            'name' => 'Test Product', 'slug' => 'test-product', 'price' => 100,
            'is_active' => true, 'approval_status' => 'approved',
        ]);
        $this->variant = $product->variants()->create(['size' => 'M', 'color' => 'Black', 'sku' => 'TEST-M', 'stock_quantity' => 30, 'is_available' => true]);
        Setting::query()->create(['key' => 'shipping_fee', 'value' => '10']);
        Setting::query()->create(['key' => 'free_shipping_threshold', 'value' => '500']);
    }

    public function test_checkout_retries_do_not_double_debit_and_cancellation_restores_wallet(): void
    {
        $this->credit(40);
        $order = $this->checkout('split-tender');
        $this->assertEquals(40, $order->wallet_paid);
        $this->assertSame('unpaid', $order->payment_status);
        $this->assertSame($order->id, $this->checkout('split-tender')->id);
        $this->getJson('/api/wallet')->assertJsonPath('data.balance', 0);

        $this->postJson("/api/orders/{$order->order_number}/cancel")->assertOk();
        $this->getJson('/api/wallet')->assertJsonPath('data.balance', 40);

        $this->credit(70);
        $full = $this->checkout('wallet-in-full');
        $this->assertEquals(110, $full->wallet_paid);
        $this->assertSame('paid', $full->payment_status);

        $this->credit(150);
        $selected = $this->checkout('selected-wallet-amount', '25.50');
        $this->assertEquals(25.50, $selected->wallet_paid);
        $this->assertSame('unpaid', $selected->payment_status);
        $this->getJson('/api/wallet')->assertJsonPath('data.balance', 124.5);

        $this->expectException(QueryException::class);
        DB::table('wallet_entries')->update(['amount_minor' => 0]);
    }

    public function test_dispute_blocks_settlement_and_admin_resolution_refunds_once(): void
    {
        $order = $this->deliver($this->checkout('dispute'));
        Sanctum::actingAs($this->admin);
        $this->postJson('/api/admin/payments', ['store_id' => $this->store->id])->assertUnprocessable();
        Sanctum::actingAs($this->buyer);
        $disputeId = $this->postJson("/api/orders/{$order->id}/disputes", ['reason' => 'A delivery issue'])
            ->assertCreated()->json('data.id');

        Sanctum::actingAs($this->seller);
        $this->postJson("/api/agency/disputes/{$disputeId}/respond", ['response' => 'Investigated'])->assertOk();
        $this->travel(4)->days();
        $this->artisan('marketplace:release-escrow')->assertSuccessful();
        $this->assertSame('pending', $order->commission()->firstOrFail()->status);

        Sanctum::actingAs($this->admin);
        $this->postJson("/api/admin/disputes/{$disputeId}/resolve", ['outcome' => 'refunded', 'note' => 'Buyer refund'])->assertOk();
        $this->postJson("/api/admin/disputes/{$disputeId}/resolve", ['outcome' => 'refunded', 'note' => 'Retry'])->assertUnprocessable();
        Sanctum::actingAs($this->buyer);
        $this->getJson('/api/wallet')->assertJsonPath('data.balance', 110);

        $this->expectException(QueryException::class);
        DB::table('audit_events')->delete();
    }

    public function test_returns_require_inspection_and_reduce_seller_payout_and_cashback(): void
    {
        $order = $this->deliver($this->checkout('return'));
        Sanctum::actingAs($this->buyer);
        $request = [
            'order_item_id' => $order->items()->firstOrFail()->id,
            'reason' => 'Item damaged', 'reason_code' => 'damaged', 'type' => 'return',
        ];
        $returnId = $this->postJson('/api/returns', $request)->assertCreated()
            ->assertJsonPath('data.reason_code', 'damaged')->json('data.id');
        $this->postJson('/api/returns', $request)->assertUnprocessable();
        Sanctum::actingAs($this->seller);

        $path = "/api/agency/returns/{$returnId}/status";
        $this->postJson($path, ['status' => 'approved'])->assertOk();
        $this->postJson($path, ['status' => 'completed'])->assertUnprocessable();
        $this->postJson($path, ['status' => 'received'])->assertJsonPath('data.inspection_status', 'pending');
        $this->postJson($path, ['status' => 'inspection_passed'])->assertJsonPath('data.inspection_status', 'passed');
        $this->postJson($path, ['status' => 'completed'])->assertOk()->assertJsonPath('data.refund_amount', 100);

        $this->travel(4)->days();
        $this->artisan('marketplace:release-escrow')->assertSuccessful();
        $this->assertEquals(0, $order->commission()->firstOrFail()->agency_amount);
        Sanctum::actingAs($this->buyer);
        $this->getJson('/api/wallet')->assertJsonPath('data.balance', 100);
    }

    public function test_acceptance_releases_escrow_and_eligible_cashback_is_posted_once(): void
    {
        $order = $this->deliver($this->checkout('accepted'));
        Sanctum::actingAs($this->buyer);
        $this->postJson("/api/orders/{$order->id}/accept-delivery")->assertOk();
        $this->getJson('/api/wallet')->assertJsonPath('data.balance', 0);

        Sanctum::actingAs($this->admin);
        $this->postJson('/api/admin/payments', ['store_id' => $this->store->id])->assertCreated()->assertJsonPath('data.amount', 90);
        $this->postJson('/api/admin/payments', ['store_id' => $this->store->id])->assertUnprocessable();
        $this->travel(4)->days();
        $this->artisan('marketplace:release-escrow')->assertSuccessful();
        $this->artisan('marketplace:release-escrow')->assertSuccessful();
        Sanctum::actingAs($this->buyer);
        $this->getJson('/api/wallet')->assertJsonPath('data.balance', 2);
    }

    public function test_reviews_require_delivery_and_flagged_reviews_require_moderation(): void
    {
        Sanctum::actingAs($this->buyer);
        $path = '/api/products/test-product/reviews';
        $payload = ['rating' => 4, 'body' => 'See https://example.test'];
        $this->postJson($path, $payload)->assertUnprocessable();
        $this->deliver($this->checkout('review'));
        Sanctum::actingAs($this->buyer);
        $this->postJson($path, $payload)->assertCreated()->assertJsonPath('data.status', 'pending');
        $this->getJson($path)->assertJsonCount(0, 'data.items');
        Sanctum::actingAs($this->admin);
        $id = $this->getJson('/api/admin/reviews/pending')->assertOk()->json('data.items.0.id');
        $this->postJson("/api/admin/reviews/{$id}/moderate", ['status' => 'published'])->assertOk();
        $this->getJson($path)->assertJsonCount(1, 'data.items');
        $this->getJson('/api/products/test-product')->assertOk()->assertJsonPath('data.seller_trust.on_time_shipping_rate', 100);
    }

    public function test_split_order_rejection_and_cancellation_reconcile_one_customer_debit(): void
    {
        $secondSeller = User::factory()->create(['role' => User::ROLE_AGENCY, 'is_active' => true]);
        $secondStore = Store::create([
            'user_id' => $secondSeller->id, 'slug' => 'second-store', 'name' => 'Second Store',
            'commission_rate' => 10, 'status' => Store::STATUS_ACTIVE,
        ]);
        $product = $this->variant->product->replicate();
        $product->store_id = $secondStore->id;
        $product->slug = 'second-product';
        $product->save();
        $variant = $this->variant->replicate();
        $variant->sku = 'SECOND-M';
        $variant->product_id = $product->id;
        $variant->save();

        $this->credit(210);
        Sanctum::actingAs($this->buyer);
        $data = $this->postJson('/api/orders', [
            'items' => [
                ['variant_id' => $this->variant->id, 'quantity' => 1],
                ['variant_id' => $variant->id, 'quantity' => 1],
            ],
            'use_wallet' => true, 'payment_method' => 'cod', 'checkout_key' => 'split-wallet',
            'shipping' => ['name' => 'Buyer', 'phone' => '0955555555', 'city' => 'Damascus', 'address' => 'Test location'],
        ])->assertCreated()->assertJsonPath('data.wallet_paid', 210)->json('data');
        $child = collect($data['children'])->firstWhere('store_id', $secondStore->id);

        Sanctum::actingAs($secondSeller);
        $this->postJson("/api/agency/orders/{$child['id']}/items/{$child['items'][0]['id']}/reject", ['reason' => 'Unavailable'])->assertOk();
        Sanctum::actingAs($this->buyer);
        $this->getJson('/api/wallet')->assertJsonPath('data.balance', 100);
        $this->postJson("/api/orders/{$data['order_number']}/cancel")->assertOk();
        $this->getJson('/api/wallet')->assertJsonPath('data.balance', 210);
    }

    public function test_later_payout_recovers_refund_from_early_settlement(): void
    {
        $first = $this->deliver($this->checkout('early-seller-payout'));
        Sanctum::actingAs($this->buyer);
        $this->postJson("/api/orders/{$first->id}/accept-delivery")->assertOk();
        Sanctum::actingAs($this->admin);
        $this->postJson('/api/admin/payments', ['store_id' => $this->store->id])->assertCreated()->assertJsonPath('data.amount', 90);
        Sanctum::actingAs($this->buyer);
        $returnId = $this->postJson('/api/returns', [
            'order_item_id' => $first->items()->firstOrFail()->id,
            'reason' => 'Wrong product', 'reason_code' => 'wrong_item', 'type' => 'return',
        ])->assertCreated()->json('data.id');
        Sanctum::actingAs($this->seller);
        foreach (['approved', 'received', 'inspection_passed', 'completed'] as $status) {
            $this->postJson("/api/agency/returns/{$returnId}/status", ['status' => $status])->assertOk();
        }

        $second = $this->deliver($this->checkout('next-seller-payout'));
        $this->travel(4)->days();
        $this->artisan('marketplace:release-escrow')->assertSuccessful();
        $this->assertSame('confirmed', $second->commission()->firstOrFail()->status);
        Sanctum::actingAs($this->admin);
        $payment = $this->postJson('/api/admin/payments', ['store_id' => $this->store->id])
            ->assertCreated()->assertJsonPath('data.amount', 0)->json('data.id');
        $this->assertDatabaseHas('seller_recoveries', ['return_request_id' => $returnId, 'payment_id' => $payment]);
        Sanctum::actingAs($this->buyer);
        $this->getJson('/api/wallet')->assertJsonPath('data.balance', 2);
        $this->assertDatabaseHas('wallet_entries', ['type' => 'return_refund', 'amount_minor' => 10000]);
        $this->assertSame(1, DB::table('wallet_entries')->where('type', 'cashback')->count());
    }

    public function test_exchange_requires_matching_available_replacement_and_updates_stock_once(): void
    {
        $replacement = $this->variant->product->variants()->create([
            'size' => 'L', 'color' => 'Black', 'sku' => 'TEST-L', 'stock_quantity' => 2, 'is_available' => true,
        ]);
        $order = $this->deliver($this->checkout('exchange'));
        Sanctum::actingAs($this->buyer);
        $returnId = $this->postJson('/api/returns', [
            'order_item_id' => $order->items()->firstOrFail()->id,
            'reason' => 'Wrong size', 'reason_code' => 'size_fit', 'type' => 'exchange', 'requested_size' => 'L',
        ])->assertCreated()->json('data.id');
        Sanctum::actingAs($this->seller);
        $path = "/api/agency/returns/{$returnId}/status";
        foreach (['approved', 'received', 'inspection_passed', 'completed'] as $status) {
            $this->postJson($path, ['status' => $status])->assertOk();
        }
        $this->postJson($path, ['status' => 'completed'])->assertUnprocessable();
        $this->assertEquals(1, $replacement->refresh()->stock_quantity);
        Sanctum::actingAs($this->buyer);
        $this->getJson('/api/wallet')->assertJsonPath('data.balance', 0);
    }

    public function test_repeated_sensitive_requests_are_rate_limited(): void
    {
        Sanctum::actingAs($this->buyer);
        for ($attempt = 1; $attempt <= 8; $attempt++) {
            $this->postJson('/api/returns', [])->assertUnprocessable();
        }
        $this->postJson('/api/returns', [])->assertTooManyRequests();
    }

    private function credit(int $amount): void
    {
        Sanctum::actingAs($this->admin);
        $data = ['email' => $this->buyer->email, 'amount' => $amount, 'reference' => 'credit-'.$amount, 'reason' => 'Test credit'];
        $this->postJson('/api/admin/wallet/credits', $data)->assertOk();
        $this->postJson('/api/admin/wallet/credits', $data)->assertOk();
    }

    private function checkout(string $key, ?string $walletAmount = null): Order
    {
        Sanctum::actingAs($this->buyer);
        $response = $this->postJson('/api/orders', [
            'items' => [['variant_id' => $this->variant->id, 'quantity' => 1]],
            'payment_method' => 'cod', 'use_wallet' => true, 'checkout_key' => $key, 'wallet_amount' => $walletAmount,
            'shipping' => ['name' => 'Buyer', 'phone' => '0955555555', 'city' => 'Damascus', 'address' => 'Test location'],
        ])->assertCreated();

        return Order::findOrFail($response->json('data.id'));
    }

    private function deliver(Order $order): Order
    {
        Sanctum::actingAs($this->seller);
        $this->postJson("/api/agency/orders/{$order->id}/confirm")->assertOk();
        foreach (['preparing', 'at_sorting'] as $status) {
            $this->postJson("/api/agency/orders/{$order->id}/status", ['status' => $status])->assertOk();
        }
        Sanctum::actingAs($this->admin);
        foreach (['shipped', 'delivered'] as $status) {
            $this->postJson("/api/admin/orders/{$order->id}/status", ['status' => $status])->assertOk();
        }

        return $order->refresh();
    }
}
