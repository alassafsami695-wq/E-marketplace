<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->timestamp('inspection_ends_at')->nullable()->index();
            $table->timestamp('buyer_accepted_at')->nullable();
            $table->timestamp('cashback_processed_at')->nullable();
            $table->decimal('wallet_paid', 12, 2)->default(0);
            $table->string('checkout_key', 64)->nullable();
            $table->string('checkout_fingerprint', 64)->nullable();
            $table->unique(['user_id', 'checkout_key']);
        });

        Schema::table('return_requests', function (Blueprint $table) {
            $table->string('reason_code', 24)->default('other');
            $table->string('inspection_status', 16)->nullable();
            $table->decimal('refund_amount', 12, 2)->default(0);
        });

        Schema::create('wallet_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->string('reference', 120)->unique();
            $table->string('type', 32);
            $table->bigInteger('amount_minor');
            $table->timestamp('created_at');
            $table->index(['user_id', 'id']);
        });

        Schema::create('order_disputes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->unique()->constrained()->restrictOnDelete();
            $table->text('reason');
            $table->text('seller_response')->nullable();
            $table->text('resolution_note')->nullable();
            $table->string('status', 16)->default('open')->index();
            $table->timestamps();
        });

        Schema::create('seller_recoveries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained()->restrictOnDelete();
            $table->foreignId('return_request_id')->unique()->constrained()->restrictOnDelete();
            $table->foreignId('payment_id')->nullable()->constrained()->restrictOnDelete();
            $table->decimal('amount', 12, 2);
            $table->index(['store_id', 'payment_id']);
        });

        Schema::create('product_reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('order_item_id')->constrained()->restrictOnDelete();
            $table->unsignedTinyInteger('rating');
            $table->text('body');
            $table->string('normalized_body', 64)->index();
            $table->json('flags');
            $table->string('status', 16)->index();
            $table->timestamps();
            $table->unique(['product_id', 'user_id']);
        });

        Schema::create('audit_events', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->string('action', 64);
            $table->unsignedBigInteger('subject_id');
            $table->json('details');
            $table->timestamp('created_at');
        });

        foreach (['audit_events', 'wallet_entries'] as $table) {
            foreach (['UPDATE', 'DELETE'] as $operation) {
                $name = $table.'_no_'.strtolower($operation);
                $failure = match (DB::getDriverName()) {
                    'mysql', 'mariadb' => "SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Append-only table'",
                    'sqlite' => "BEGIN SELECT RAISE(ABORT, 'Append-only table'); END",
                    default => throw new RuntimeException('Append-only triggers require MySQL or SQLite.'),
                };
                DB::unprepared("CREATE TRIGGER {$name} BEFORE {$operation} ON {$table} FOR EACH ROW {$failure}");
            }
        }
    }

    public function down(): void
    {
        foreach (['audit_events', 'product_reviews', 'seller_recoveries', 'order_disputes', 'wallet_entries'] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('return_requests', fn (Blueprint $table) => $table->dropColumn(['reason_code', 'inspection_status', 'refund_amount']));
        Schema::table('orders', function (Blueprint $table) {
            $table->dropUnique(['user_id', 'checkout_key']);
            $table->dropIndex(['inspection_ends_at']);
            $table->dropColumn(['inspection_ends_at', 'buyer_accepted_at', 'cashback_processed_at', 'wallet_paid', 'checkout_key', 'checkout_fingerprint']);
        });
    }
};
