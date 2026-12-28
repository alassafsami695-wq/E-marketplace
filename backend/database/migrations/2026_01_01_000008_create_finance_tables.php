<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // جدول المدفوعات/التسويات للوكالات (payments)
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained('stores')->restrictOnDelete();
            $table->string('reference')->unique();
            $table->decimal('amount', 12, 2);
            $table->unsignedInteger('commissions_count')->default(0);
            $table->date('period_from')->nullable();
            $table->date('period_to')->nullable();
            $table->enum('method', ['bank_transfer', 'wallet', 'cash'])->default('bank_transfer');
            $table->enum('status', ['pending', 'paid', 'cancelled'])->default('paid');
            $table->text('notes')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        // جدول العمولات (commissions): توثيق صافي ربح المنصة والمبلغ المستحق لكل وكالة
        Schema::create('commissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->foreignId('store_id')->constrained('stores')->restrictOnDelete();
            $table->foreignId('payment_id')->nullable()->constrained('payments')->nullOnDelete();
            $table->decimal('base_amount', 12, 2)->default(0);   // قيمة البضاعة بعد الخصم
            $table->decimal('rate', 5, 2)->default(0);            // نسبة عمولة المنصة
            $table->decimal('amount', 12, 2)->default(0);         // عمولة المنصة (ربح المنصة)
            $table->decimal('agency_amount', 12, 2)->default(0);  // صافي مستحق الوكالة
            $table->enum('status', ['pending', 'confirmed', 'settled', 'cancelled'])->default('pending')->index();
            $table->timestamps();

            $table->unique('order_id');
            $table->index(['store_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('commissions');
        Schema::dropIfExists('payments');
    }
};
