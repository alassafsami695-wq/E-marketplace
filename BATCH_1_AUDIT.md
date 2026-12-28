# Marketplace audit before Batch 1

The marketplace uses Laravel 11 and Sanctum for the API, MySQL for storage, Next.js for the storefront and staff dashboards, and Flutter for the customer app. Statuses below describe the repository before implementation.

| # | Feature | Status | Evidence |
|---|---|---|---|
| 1 | Conversational and visual search | MISSING | [CatalogController](backend/app/Http/Controllers/Api/CatalogController.php), [web shop](web/src/app/shop/page.tsx), and [mobile shop](mobile/lib/screens/shop_screen.dart) use text queries and filters. |
| 2 | Product comparison and personalized recommendations | PARTIAL | [CatalogController](backend/app/Http/Controllers/Api/CatalogController.php) supplies related products by taxonomy. Neither comparison nor personalization was implemented. |
| 3 | Shoppable reels or short videos | MISSING | The [product schema](backend/database/migrations/2026_01_01_000003_create_products_table.php), [web product detail](web/src/components/ProductDetail.tsx), and [mobile product screen](mobile/lib/screens/product_screen.dart) use images. |
| 4 | Escrow, staged payouts, and disputes | PARTIAL | [OrderService](backend/app/Services/OrderService.php) confirmed commissions on delivery and [AdminFinanceController](backend/app/Http/Controllers/Admin/AdminFinanceController.php) recorded settlements. Inspection holds and disputes were missing. |
| 5 | Data-driven trust badges | MISSING | [StoreResource](backend/app/Http/Resources/StoreResource.php) exposes seller profiles. There were no seller service metrics or thresholds for badges. |
| 6 | Automated returns and exchanges | PARTIAL | [ReturnService](backend/app/Services/ReturnService.php), [ReturnCard](web/src/components/ReturnCard.tsx), and [mobile returns](mobile/lib/screens/returns_screen.dart) supported requests and status updates. Structured reasons, inspection decisions, and refunds were missing. |
| 7 | Customer wallet and cashback | MISSING | The [finance migration](backend/database/migrations/2026_01_01_000008_create_finance_tables.php) used wallet as a seller payout method. The customer ledger, cashback, and wallet checkout were absent. |
| 8 | Smart reorder alerts and subscriptions | MISSING | [API routes](backend/routes/api.php), [web orders](web/src/app/account/orders/page.tsx), and [mobile orders](mobile/lib/screens/orders_screen.dart) supported order history. Recurring orders and reminders were absent. |
| 9 | Shared carts and gift lists | MISSING | [CartContext](web/src/context/CartContext.tsx) and [mobile app state](mobile/lib/core/app_state.dart) store carts locally. [FavoriteController](backend/app/Http/Controllers/Api/FavoriteController.php) handles private favorites. |
| 10 | Flexible seller promotions | PARTIAL | [Coupon](backend/app/Models/Coupon.php) and [admin coupons](web/src/app/admin/coupons/page.tsx) support coupons. Seller bulk pricing, Buy X Get Y, and flash-sale rules were absent. |
| 11 | Actionable seller analytics | PARTIAL | [AgencyDashboardController](backend/app/Http/Controllers/Agency/AgencyDashboardController.php) and [AdminReportController](backend/app/Http/Controllers/Admin/AdminReportController.php) report sales and dues. No abandonment, zero-result searches, or seller net-profit reports were found. |
| 12 | Real-time inventory and exportable invoices | PARTIAL | [AgencyProductController](backend/app/Http/Controllers/Agency/AgencyProductController.php) updates variant stock. Push-based synchronization and PDF/CSV invoice exports were absent. |
| 13 | Structured product catalog and feeds | PARTIAL | [ProductResource](backend/app/Http/Resources/ProductResource.php) supplies structured API JSON, and the [site map](web/src/app/sitemap.ts) supplies sitemap XML. There were no dedicated merchant feeds. |
| 14 | Multi-channel notification preferences | PARTIAL | [NotificationService](backend/app/Services/NotificationService.php) and [PushService](mobile/lib/core/push_service.dart) support in-app and push delivery. Users had no per-channel preferences. |
| 15 | Anti-fraud, rate limiting, and audit logs | PARTIAL | [API routes](backend/routes/api.php) throttled several sensitive routes, and [OrderStatusHistory](backend/app/Models/OrderStatusHistory.php) tracked order transitions. There was no review screening or append-only audit log. |

## حماية الطلب والمحفظة

- بعد تسجيل التسليم، تبقى مستحقات الوكالة معلّقة حتى يؤكّد المشتري الاستلام أو تنتهي فترة فحص مدتها ثلاثة أيام. النزاعات وطلبات الإرجاع النشطة تؤخّر التسوية حتى البتّ فيها. تحسب فترة الفحص لكل طلب وكالة على حدة.
- تفصل الإدارة في النزاع، ويمكن للوكالة الرد عبر لوحة الويب. بعد استلام المرتجع وتسجيل نتيجة الفحص، يصرف النظام المبلغ المستردّ إلى المحفظة أو يخصم مخزون المقاس البديل عند إكمال الاستبدال. يُستردّ نصيب الوكالة من تسوية لاحقة إذا صُرف قبل إتمام الإرجاع.
- تُستخدم المحفظة لدفع كامل قيمة الطلب أو جزء منها. يكسب المشتري استرداداً نقدياً بنسبة 2% على قيمة البضاعة بعد الخصومات والمرتجعات، بعد انقضاء فترة الفحص والبتّ في المطالبات.
- تُعرض مؤشرات أداء الوكالة لآخر 90 يوماً. تُمنح الشارات من خمس حالات مؤهلة على الأقل. الشحن في الموعد يعني الشحن خلال ثلاثة أيام من التأكيد، وتُقاس الاستجابة الأولى من إنشاء الطلب إلى أول إجراء مسجّل للوكالة.
- مسار البطاقة والتسويات محلي وتجريبي. تُسجَّل التسوية داخل المنصة وتُقيد الاستردادات في محفظة المشتري. يرفض محرك قاعدة البيانات تعديل سجلات التدقيق والمحفظة أو حذفها عبر عمليات الصفوف. في الإنتاج، افصل صلاحيات ترحيل البنية عن صلاحيات مستخدم التطبيق.

بعد تطبيق الترحيلات من مجلد `backend`، شغّل مجدول Laravel المحلي في نافذة منفصلة.

```powershell
php artisan migrate
php artisan schedule:work
```

يُشغّل المجدول مهمة الإفراج عن المبالغ المستحقة وإضافة الاسترداد النقدي كل خمس دقائق. للتشغيل اليدوي استخدم `php artisan marketplace:release-escrow`.

راجع [تدقيق الميزات قبل الدفعة الأولى](BATCH_1_AUDIT.md).
