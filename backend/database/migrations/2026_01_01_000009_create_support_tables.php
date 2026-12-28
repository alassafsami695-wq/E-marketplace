<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // طلبات الاستبدال والإرجاع
        Schema::create('return_requests', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->foreignId('order_item_id')->constrained('order_items')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('store_id')->constrained('stores')->restrictOnDelete();
            $table->enum('type', ['exchange', 'return'])->default('exchange');
            $table->string('reason');
            $table->string('requested_size', 30)->nullable();
            $table->enum('status', ['requested', 'approved', 'rejected', 'received', 'completed', 'cancelled'])->default('requested')->index();
            $table->text('agency_note')->nullable();
            $table->text('admin_note')->nullable();
            $table->json('timeline')->nullable();
            $table->timestamps();
        });

        // رموز أجهزة الإشعارات الفورية (Firebase)
        Schema::create('device_tokens', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('token', 500)->unique();
            $table->enum('platform', ['android', 'ios', 'web'])->default('android');
            $table->timestamps();
        });

        // إعدادات المنصة
        Schema::create('settings', function (Blueprint $table) {
            $table->string('key')->primary();
            $table->text('value')->nullable();
            $table->timestamps();
        });

        // إشعارات التطبيق (Laravel Notifications)
        Schema::create('notifications', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('type');
            $table->morphs('notifiable');
            $table->text('data');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notifications');
        Schema::dropIfExists('settings');
        Schema::dropIfExists('device_tokens');
        Schema::dropIfExists('return_requests');
    }
};
