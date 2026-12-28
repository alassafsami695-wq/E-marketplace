<?php

use App\Http\Controllers\Admin\AdminCouponController;
use App\Http\Controllers\Admin\AdminDashboardController;
use App\Http\Controllers\Admin\AdminFinanceController;
use App\Http\Controllers\Admin\AdminOrderController;
use App\Http\Controllers\Admin\AdminProductController;
use App\Http\Controllers\Admin\AdminReportController;
use App\Http\Controllers\Admin\AdminReturnController;
use App\Http\Controllers\Admin\AdminSettingsController;
use App\Http\Controllers\Admin\AdminStoreController;
use App\Http\Controllers\Admin\AdminTaxonomyController;
use App\Http\Controllers\Agency\AgencyDashboardController;
use App\Http\Controllers\Agency\AgencyOrderController;
use App\Http\Controllers\Agency\AgencyPayoutController;
use App\Http\Controllers\Agency\AgencyProductController;
use App\Http\Controllers\Agency\AgencyReturnController;
use App\Http\Controllers\Api\AddressController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CatalogController;
use App\Http\Controllers\Api\DeviceTokenController;
use App\Http\Controllers\Api\DisputeController;
use App\Http\Controllers\Api\FavoriteController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\ReturnController;
use App\Http\Controllers\Api\ReviewController;
use App\Http\Controllers\Api\WalletController;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes — منصة وساطة الأزياء
|--------------------------------------------------------------------------
| RESTful API موحد يخدم موقع الويب (Next.js) وتطبيق الجوال الأصلي (Native).
| المصادقة عبر Laravel Sanctum (Bearer Tokens).
*/

Route::get('/', fn () => response()->json([
    'name' => 'Fashion Souk API',
    'version' => '1.0.0',
    'docs' => '/api/home',
]));

/* ============================ المصادقة ============================ */
Route::prefix('auth')->group(function () {
    Route::post('register', [AuthController::class, 'register'])->middleware('throttle:10,1');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:10,1');
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::post('logout', [AuthController::class, 'logout']);
        Route::put('profile', [AuthController::class, 'updateProfile']);
        Route::post('change-password', [AuthController::class, 'changePassword'])->middleware('throttle:5,1,password');
    });
});

/* ============================ الكتالوج العام ============================ */
Route::get('home', [CatalogController::class, 'home']);
Route::get('products', [CatalogController::class, 'products']);
Route::get('products/{slug}', [CatalogController::class, 'product']);
Route::get('products/{slug}/reviews', [ReviewController::class, 'index'])->middleware('throttle:60,1,public-reviews');
Route::get('brands', [CatalogController::class, 'brands']);
Route::get('brands/{slug}', [CatalogController::class, 'brand']);
Route::get('categories', [CatalogController::class, 'categories']);
Route::get('categories/{slug}', [CatalogController::class, 'category']);
Route::get('settings/public', [CatalogController::class, 'settings']);
Route::post('coupons/validate', [CatalogController::class, 'validateCoupon'])->middleware('throttle:30,1');
Route::post('orders/track', [OrderController::class, 'track'])->middleware('throttle:20,1');

/* ============================ الزبائن (تسجيل الدخول) ============================ */
Route::middleware('auth:sanctum')->group(function () {
    Route::get('wallet', [WalletController::class, 'show']);
    Route::post('orders/{order}/accept-delivery', [DisputeController::class, 'accept'])->middleware('throttle:12,1,inspection');
    Route::post('orders/{order}/disputes', [DisputeController::class, 'store'])->middleware('throttle:6,1,dispute');
    Route::post('products/{slug}/reviews', [ReviewController::class, 'store'])->middleware('throttle:8,1,review');

    // المفضلة المتزامنة
    Route::get('favorites', [FavoriteController::class, 'index']);
    Route::post('favorites/{productId}', [FavoriteController::class, 'toggle']);
    Route::delete('favorites/{productId}', [FavoriteController::class, 'destroy']);

    // العناوين
    Route::get('addresses', [AddressController::class, 'index']);
    Route::post('addresses', [AddressController::class, 'store']);
    Route::put('addresses/{address}', [AddressController::class, 'update']);
    Route::delete('addresses/{address}', [AddressController::class, 'destroy']);

    // الطلبات وتتبعها
    Route::get('orders', [OrderController::class, 'index']);
    Route::post('orders', [OrderController::class, 'store'])->middleware('throttle:20,1');
    Route::get('orders/{orderNumber}', [OrderController::class, 'show']);
    Route::post('orders/{orderNumber}/cancel', [OrderController::class, 'cancel'])->middleware('throttle:10,1,cancel');

    // الاستبدال والإرجاع
    Route::get('returns', [ReturnController::class, 'index']);
    Route::post('returns', [ReturnController::class, 'store'])->middleware('throttle:8,1,returns');

    // الإشعارات
    Route::get('notifications', [NotificationController::class, 'index']);
    Route::post('notifications/read-all', [NotificationController::class, 'readAll']);
    Route::post('notifications/{id}/read', [NotificationController::class, 'markRead']);

    // أجهزة الإشعارات الفورية (Firebase)
    Route::post('device-tokens', [DeviceTokenController::class, 'store']);
    Route::delete('device-tokens', [DeviceTokenController::class, 'destroy']);
});

/* ============================ لوحة الوكالة / المورد ============================ */
Route::middleware(['auth:sanctum', 'role:agency'])->prefix('agency')->group(function () {
    Route::get('dashboard', [AgencyDashboardController::class, 'index']);
    Route::get('disputes', [DisputeController::class, 'index']);
    Route::post('disputes/{dispute}/respond', [DisputeController::class, 'respond'])->middleware('throttle:15,1,dispute-response');

    // المنتجات
    Route::get('products', [AgencyProductController::class, 'index']);
    Route::post('products', [AgencyProductController::class, 'store']);
    Route::post('products/images', [AgencyProductController::class, 'uploadImage']);
    Route::get('products/{id}', [AgencyProductController::class, 'show']);
    Route::put('products/{id}', [AgencyProductController::class, 'update']);
    Route::delete('products/{id}', [AgencyProductController::class, 'destroy']);
    Route::post('products/{id}/toggle-active', [AgencyProductController::class, 'toggleActive']);

    // المتغيرات (مقاسات/ألوان) والتحكم السريع
    Route::post('products/{productId}/variants', [AgencyProductController::class, 'storeVariant']);
    Route::put('variants/{variantId}', [AgencyProductController::class, 'updateVariant']);
    Route::patch('variants/{variantId}/availability', [AgencyProductController::class, 'updateAvailability']);
    Route::delete('variants/{variantId}', [AgencyProductController::class, 'destroyVariant']);

    // الطلبات
    Route::get('orders', [AgencyOrderController::class, 'index']);
    Route::get('orders/{id}', [AgencyOrderController::class, 'show']);
    Route::post('orders/{id}/confirm', [AgencyOrderController::class, 'confirm']);
    Route::post('orders/{orderId}/items/{itemId}/reject', [AgencyOrderController::class, 'rejectItem']);
    Route::post('orders/{id}/status', [AgencyOrderController::class, 'updateStatus'])->middleware('throttle:30,1,agency-order-status');

    // الاستبدال والإرجاع
    Route::get('returns', [AgencyReturnController::class, 'index']);
    Route::post('returns/{id}/status', [AgencyReturnController::class, 'updateStatus'])->middleware('throttle:30,1,agency-returns');

    // المستحقات والتسويات
    Route::get('payouts', [AgencyPayoutController::class, 'index']);
});

/* ============================ لوحة الإدارة العليا ============================ */
Route::middleware(['auth:sanctum', 'role:admin'])->prefix('admin')->group(function () {
    Route::get('dashboard', [AdminDashboardController::class, 'index']);
    Route::get('disputes', [DisputeController::class, 'index']);
    Route::post('disputes/{dispute}/resolve', [DisputeController::class, 'resolve'])->middleware('throttle:20,1,dispute-resolution');
    Route::post('wallet/credits', [WalletController::class, 'credit'])->middleware('throttle:20,1,compensation');
    Route::get('reviews/pending', [ReviewController::class, 'pending']);
    Route::post('reviews/{id}/moderate', [ReviewController::class, 'moderate'])->middleware('throttle:30,1,review-moderation');
    Route::get('audit-events', fn () => response()->json([
        'success' => true,
        'data' => DB::table('audit_events')->latest('id')->paginate(25),
    ]));
    Route::get('reports/sales', [AdminReportController::class, 'sales']);

    // الوكالات
    Route::get('stores', [AdminStoreController::class, 'index']);
    Route::post('stores', [AdminStoreController::class, 'store']);
    Route::get('stores/{id}', [AdminStoreController::class, 'show']);
    Route::put('stores/{id}', [AdminStoreController::class, 'update']);
    Route::patch('stores/{id}/status', [AdminStoreController::class, 'updateStatus']);

    // اعتماد المنتجات
    Route::get('products', [AdminProductController::class, 'index']);
    Route::patch('products/{id}/approval', [AdminProductController::class, 'approval']);
    Route::patch('products/{id}/toggle-active', [AdminProductController::class, 'toggleActive']);
    Route::delete('products/{id}', [AdminProductController::class, 'destroy']);

    // الطلبات
    Route::get('orders', [AdminOrderController::class, 'index']);
    Route::get('orders/{id}', [AdminOrderController::class, 'show']);
    Route::post('orders/{id}/status', [AdminOrderController::class, 'updateStatus'])->middleware('throttle:30,1,admin-order-status');

    // الكوبونات
    Route::get('coupons', [AdminCouponController::class, 'index']);
    Route::post('coupons', [AdminCouponController::class, 'store']);
    Route::put('coupons/{id}', [AdminCouponController::class, 'update']);
    Route::delete('coupons/{id}', [AdminCouponController::class, 'destroy']);

    // العمولات والمدفوعات (التسويات المالية)
    Route::get('commissions', [AdminFinanceController::class, 'commissions']);
    Route::get('payments', [AdminFinanceController::class, 'payments']);
    Route::post('payments', [AdminFinanceController::class, 'storePayment'])->middleware('throttle:10,1,payout');
    Route::get('payments/{id}', [AdminFinanceController::class, 'showPayment']);

    // المرتجعات والاستبدال
    Route::get('returns', [AdminReturnController::class, 'index']);
    Route::post('returns/{id}/status', [AdminReturnController::class, 'updateStatus'])->middleware('throttle:30,1,admin-returns');

    // التصنيفات والماركات
    Route::get('categories', [AdminTaxonomyController::class, 'categories']);
    Route::post('categories', [AdminTaxonomyController::class, 'storeCategory']);
    Route::put('categories/{id}', [AdminTaxonomyController::class, 'updateCategory']);
    Route::delete('categories/{id}', [AdminTaxonomyController::class, 'destroyCategory']);

    Route::get('brands', [AdminTaxonomyController::class, 'brands']);
    Route::post('brands', [AdminTaxonomyController::class, 'storeBrand']);
    Route::put('brands/{id}', [AdminTaxonomyController::class, 'updateBrand']);
    Route::delete('brands/{id}', [AdminTaxonomyController::class, 'destroyBrand']);

    // إعدادات المنصة
    Route::get('settings', [AdminSettingsController::class, 'index']);
    Route::put('settings', [AdminSettingsController::class, 'update']);
});
