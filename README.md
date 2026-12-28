# منصة وساطة الأزياء — Fashion Souk

تنفيذ كامل لوثيقة المتطلبات والمعمارية **«منصة وساطة الأزياء»**: سوق إلكتروني فاخر متعدد الوكالات (Multi-Vendor / Dropshipping) يجمع الزبائن والوكالات والإدارة في مكان واحد، بواجهة عربية RTL بأسلوب فاخر بسيط (Minimal Luxury).

يتكوّن المشروع من أربعة أجزاء متكاملة:

| الجزء | التقنية | العنوان المحلي |
|---|---|---|
| `backend/` | Laravel 11 REST API + Sanctum (Bearer Tokens) + MySQL 8 | `http://127.0.0.1:8000/api` |
| `web/` | Next.js 14 (App Router) + TypeScript + CSS مخصص — متجر الزبون + لوحة الوكالة + لوحة الإدارة | `http://localhost:3000` |
| `mobile/` | Flutter (Android / iOS) — تطبيق الزبون الأصلي | محاكي أندرويد: `http://10.0.2.2:8000/api` |
| `scripts/` | سكربتات تشغيل محلية + اختبار دخان شامل للـ API | — |

---

## 1. التشغيل السريع

### المتطلبات المسبقة

- PHP 8.2+ مع الإضافات المعتادة لـ Laravel (`pdo_mysql`, `mbstring`, `openssl`, `fileinfo`, `curl`, `zip`)
- Composer
- MySQL 8 (السكربت الافتراضي يستخدم `C:\Program Files\MySQL\MySQL Server 8.0\bin`)
- Node.js 20+ و npm
- Flutter 3.41+ (لتشغيل تطبيق الجوال فقط)

> المسارات الافتراضية في السكربتات مكتوبة لبيئة التطوير الحالية: PHP في `C:\xampp\php\php.exe`، MySQL في `C:\Program Files\MySQL\MySQL Server 8.0\bin`، Flutter في `C:\Flutter\flutter\bin`. يمكن تمرير مسارات أخرى عبر المعاملات (`-Php`, `-MysqlBin`).

### الطريقة الأسرع (أمر واحد)

```powershell
powershell -ExecutionPolicy Bypass -File scripts\run-local.ps1
```

يقوم بـ:

1. `scripts\start-mysql.ps1` — يشغّل MySQL المحلي على المنفذ **3307** (ويُنشئ قاعدة `fashion_souk` إن لم تكن موجودة، ويهيّئ مجلد البيانات تلقائياً إن لم يكن موجوداً).
2. `scripts\start-backend.ps1` — يشغّل `php artisan serve` على `127.0.0.1:8000`.
3. `scripts\start-web.ps1` — يشغّل نسخة الإنتاج `npm run start` على المنفذ `3000` (يتطلب وجود بناء سابق في `web\.next`؛ استخدم `-WebMode dev` لتشغيل وضع التطوير).

كل سكربت يتجاهل التشغيل إذا كان المنفذ يستمع بالفعل، ويمكن تشغيله منفرداً.

### التشغيل اليدوي (خطوة بخطوة)

**أ) قاعدة البيانات**

```powershell
powershell -ExecutionPolicy Bypass -File scripts\start-mysql.ps1
```

الإعدادات في `backend\.env`: `DB_HOST=127.0.0.1`، `DB_PORT=3307`، `DB_DATABASE=fashion_souk`، `DB_USERNAME=root`، بدون كلمة مرور (بيئة تطوير محلية فقط).

**ب) الخادم الخلفي (Laravel)**

```powershell
cd backend
php artisan migrate --seed --force        # أول مرة فقط (أو لإعادة تعبئة البيانات التجريبية)
php artisan storage:link                  # أول مرة فقط (مرة واحدة تكفي)
php artisan serve --host=127.0.0.1 --port=8000
```

**ج) واجهة الويب (Next.js)**

```powershell
cd web
npm install                               # أول مرة فقط
npm run build                             # بناء الإنتاج
npm run start                             # http://localhost:3000
# أو أثناء التطوير:
npm run dev
```

> ⚠️ لا يمكن تشغيل `next dev` و`next build` في نفس الوقت على مجلد `.next` نفسه (يظهر خطأ EPERM على Windows). أوقف خادم التطوير ثم نفّذ البناء.

ملف `web\.env.local`:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api
API_URL_INTERNAL=http://127.0.0.1:8000/api
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

**د) تطبيق الجوال (Flutter)**

```powershell
cd mobile
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:8000/api
```

- `10.0.2.2` هو عنوان جهاز الحاسوب المضيف كما يراه **محاكي أندرويد**. على جهاز حقيقي استخدم عنوان IP للحاسوب على الشبكة نفسها، مثل: `--dart-define=API_BASE_URL=http://192.168.1.10:8000/api`.
- على محاكي iOS يمكن استخدام `http://127.0.0.1:8000/api`.
- الاتصال بالخادم المحلي عبر HTTP مسموح في `AndroidManifest.xml` (`usesCleartextTraffic="true"`) لأغراض التطوير.

---

## 2. الحسابات التجريبية

| الدور | البريد الإلكتروني | كلمة المرور | الدخول من |
|---|---|---|---|
| الإدارة العليا | `admin@fashionsouk.sy` | `Admin@1234` | `http://localhost:3000/admin` |
| وكالة 1 — وكالة 440 دمشق | `agency1@fashionsouk.sy` | `Agency@1234` | `http://localhost:3000/agency` |
| وكالة 2 — بيت ديادورة | `agency2@fashionsouk.sy` | `Agency@1234` | `http://localhost:3000/agency` |
| وكالة 3 — أتيليه لوميير | `agency3@fashionsouk.sy` | `Agency@1234` | `http://localhost:3000/agency` |
| وكالة 4 — دار الأناقة | `agency4@fashionsouk.sy` | `Agency@1234` | `http://localhost:3000/agency` |
| عميلة | `customer@fashionsouk.sy` | `Customer@1234` | الويب / تطبيق الجوال |
| عميلة | `sara@fashionsouk.sy` | `Customer@1234` | الويب / تطبيق الجوال |

**بيانات تجريبية مُعبّأة (`DatabaseSeeder`):** 4 وكالات ومتاجر، 6 تصنيفات (فساتين، أحذية، حقائب، عبايات، أطقم، إكسسوارات)، 7 ماركات من بينها **440** و**ديادورة**، 24 منتجاً بأكثر من 190 خياراً (مقاس × لون) مع صور، 2 عميلات مع عناوين ومفضلة، 5 طلبات تجريبية بحالات مختلفة (منها طلب متعدد الوكالات وطلب مُسلَّم لاختبار الاستبدال والإرجاع)، دفعة تسوية مالية، وإعدادات المنصة.

**كوبونات تجريبية:**

| الكود | الوصف |
|---|---|
| `WELCOME10` | خصم 10% بحد أقصى 3,000 ل.س |
| `FIRST50` | خصم 1,500 ل.س على الطلبات فوق 9,000 ل.س |
| `DIADORA15` | خصم 15% على تشكيلات ديادورة بحد أقصى 4,500 ل.س |
| `RAMADAN20` | كوبون منتهي الصلاحية (لاختبار رفض الكوبونات) |

---

## 3. المعمارية العامة

```
┌──────────────────────┐      ┌──────────────────────┐
│  تطبيق الجوال Flutter │      │   متجر الويب Next.js  │
│  (الزبون - RTL)       │      │  /  /shop  /product  │
└──────────┬───────────┘      │  /agency  /admin     │
           │ REST + Bearer     └──────────┬───────────┘
           │ (Sanctum Token)              │ REST + Bearer
           └──────────────┬───────────────┘
                          ▼
              ┌───────────────────────────┐
              │  Laravel 11 REST API       │
              │  /api/*                    │
              │  ─ Catalog / Auth          │
              │  ─ Customer (orders...)    │
              │  ─ Agency panel            │
              │  ─ Admin panel             │
              │  OrderService (Split Orders│
              │  + نقطة فرز واحدة)         │
              │  NotificationService + FCM │
              │  ReturnService             │
              └─────────────┬─────────────┘
                            ▼
                    MySQL 8 (fashion_souk)
```

- **API موحّد** يخدم الويب والجوال معاً، بصيغة استجابة ثابتة:
  - نجاح: `{ "success": true, "message": "...", "data": ... }`
  - قوائم مُصفّحة: `{ "success": true, "data": [...], "meta": { current_page, last_page, per_page, total } }`
  - خطأ: `{ "success": false, "message": "رسالة عربية", "errors": {...} }`
- **المصادقة:** Laravel Sanctum Bearer Tokens. التسجيل العام يُنشئ حسابات «عميل» فقط؛ حسابات الوكالات والإدارة تُدار من لوحة الإدارة. الويب يخزّن التوكن في `localStorage` (المفتاح `fs_token`)، والجوال في `SharedPreferences` (المفتاح `fs_token`).
- **اللغة:** جميع رسائل التحقق والاستجابات بالعربية (`backend/lang/ar/validation.php`)، التوقيت `Asia/Damascus`، والعملة ل.س (الليرة السورية).

### مجلدات المشروع

```
backend/                  Laravel 11 API
  app/Http/Controllers/
    Api/                  الكتالوج، المصادقة، الطلبات، المفضلة، العناوين، المرتجعات، الإشعارات، الأجهزة
    Agency/               لوحة الوكالة: الطلبات، المنتجات، المرتجعات، المستحقات
    Admin/                لوحة الإدارة: الوكالات، المنتجات، الطلبات، الكوبونات، المالية، التقارير، الإعدادات...
  app/Services/           OrderService, NotificationService, FcmService, ReturnService
  app/Models/             User, Store, Category, Brand, Product, ProductVariant, Coupon, Order, OrderItem,
                          ReturnRequest, Commission, Payment, Setting, Address, Favorite, DeviceToken ...
  database/seeders/       DatabaseSeeder (بيانات تجريبية كاملة + صور حقيقية مع بديل SVG احتياطي)
  routes/api.php          خريطة الـ API الكاملة
web/                      Next.js 14 App Router (CSS مخصص، بدون Tailwind)
  src/app/                صفحات الزبون + /agency/* + /admin/* + sitemap.ts + robots.ts
  src/components/         مكوّنات الواجهة (ProductCard, ProductDetail, DashShell, ...)
  src/lib/                عميل الـ API، الأنواع، الجلسة
mobile/                   تطبيق Flutter (Android / iOS)
  lib/core/               api_client, models, app_state, theme, format, push_service
  lib/widgets/            common (شريط التتبع البصري، بطاقة المنتج...), store_app_bar
  lib/screens/            17 شاشة: الرئيسية، التصنيفات/الماركات، المتجر، المنتج، السلة، الدفع، الطلبات، ...
scripts/                  start-mysql.ps1, start-backend.ps1, start-web.ps1, run-local.ps1, smoke-test.ps1
```

---

## 4. تغطية متطلبات الوثيقة

### 4.1 واجهة المتجر (ويب + جوال)

| المتطلب في الوثيقة | التنفيذ |
|---|---|
| هوية بصرية فاخرة بسيطة، عربية RTL، خلفية عاجية دافئة، فحمي، لون تمييز واحد | رموز تصميم موحّدة: `#FAF8F5` خلفية، `#1C1C1C` فحمي، `#6D1F2C` نبيتي عميق (لون التمييز)، ولمسات ذهبية `#A98B5B`. الويب: `web/src/app/globals.css` — الجوال: `mobile/lib/core/theme.dart` |
| شريط علوي قصير | شعار «وساطة الأزياء» + بحث + أيقونات الحساب/المفضلة/السلة/الإشعارات (الويب)، شعار + جرس الإشعارات (الجوال) |
| شريط سفلي ثابت (منطقة الإبهام): الرئيسية / التصنيفات-الماركات / السلة / حسابي | `web/src/components/MobileBottomBar.tsx` و`mobile/lib/screens/main_shell.dart` مع شارات عدّ السلة والإشعارات |
| بطاقة منتج نظيفة: صورة بنسبة ثابتة، اسم الماركة بخط صغير، اسم المنتج، السعر فقط | `web/src/components/ProductCard.tsx` و`mobile/lib/widgets/common.dart` (`ProductCard`) — بلا ألوان أو مقاسات أو أزرار شراء داخل البطاقة |
| الألوان والمقاسات داخل صفحة المنتج فقط | صفحة المنتج في الويب والجوال: معرض صور، الماركة/الاسم/السعر، دوائر ألوان، أزرار مقاسات مع شطب غير المتوفر |
| التوفر الفوري لكل (مقاس × لون) | «متوفر — جاهز للطلب» / «متبقي N فقط» / «نفدت الكمية» / «غير متوفر» أسفل الخيارات وفي الشريط السفلي |
| زر «أضف إلى السلة» في منطقة الإبهام | شريط سفلي ثابت في صفحة المنتج (الجوال) + ملاحظة «عرض السلة» بعد الإضافة |
| صفحة الدفع في صفحة واحدة | العنوان + طريقة الدفع + الكوبون + الملخص في `/checkout` (الويب) و`CheckoutScreen` (الجوال) |
| شحن موحّد: نقطة فرز واحدة، طرد واحد، رسوم شحن واحدة مهما تعدّدت الوكالات | رسوم شحن ثابتة (750 ل.س) مجاناً فوق 15,000 ل.س، تُحسب مرة واحدة على الطلب الرئيسي؛ الطلبات الفرعية للوكالات برسوم شحن صفرية |
| فلاتر ذكية: الماركة (مثل 440 / ديادورة)، التصنيف، المقاس، اللون، السعر | `/shop` (الويب) و`ShopScreen` (الجوال): بحث + فلترة متعددة الاختيارات + ترتيب (الأحدث/الأكثر رواجاً/السعر) + ترقيم صفحات |
| المفضلة المتزامنة | `GET/POST /favorites` — تُخزَّن في قاعدة البيانات وتتزامن عبر الأجهزة بمجرد تسجيل الدخول |
| كوبونات الخصم | التحقق عبر `POST /coupons/validate` ثم التطبيق عند إنشاء الطلب (`coupon_code`) مع تتبّع الاستخدام (`coupon_usages`) |
| تتبّع الطلب بصرياً | شريط مراحل: قيد التأكيد من الوكالة ← تم تأكيد الطلب ← قيد التجهيز ← في نقطة الفرز ← تم الشحن ← تم التسليم (`OrderTimeline` في الويب `web/src/components/OrderTimeline.tsx` و`OrderTimeline` في الجوال `mobile/lib/widgets/common.dart`) |
| حالة «قيد التأكيد من الوكالة» | كل طلب جديد يبدأ بحالة `pending_confirmation` («قيد التأكيد من الوكالة») حتى تؤكده الوكالة؛ يمكن للزبون الإلغاء قبل التأكيد فقط |
| سياسة الاستبدال والإرجاع ظاهرة في صفحة المنتج | بطاقة «سياسة الاستبدال والإرجاع» في صفحة المنتج (من إعدادات المنصة) |
| مسار الاستبدال والإرجاع من حساب الزبون | من صفحة الطلب المُسلَّم: «طلب استبدال المقاس أو الإرجاع» لكل قطعة + صفحة `الاستبدال والإرجاع` لمتابعة الحالة |

### 4.2 لوحة الوكالة (ويب `/agency`)

- **لوحة سريعة:** مؤشرات (طلبات جديدة، قيد التجهيز، مبيعات الشهر، مستحقات)، الطلبات الحديثة، المنتجات منخفضة المخزون.
- **الطلبات:** قائمة وفلاتر، صفحة طلب: تأكيد الطلب، رفض قطعة بسبب (مع إعادة حساب الإجماليات والعمولات)، تحديث الحالة (قيد التجهيز ← في نقطة الفرز ← تم الشحن ← تم التسليم)، وإدخال رقم الشحنة.
- **المنتجات:** إضافة/تعديل/حذف، رفع صور، إدارة الخيارات (مقاس/لون/كمية/سعر خاص/تفعيل)، تفعيل/إيقاف المنتج. المنتج الجديد يبقى بانتظار اعتماد الإدارة قبل ظهوره في المتجر.
- **الاستبدال والإرجاع:** مراجعة طلبات الزبائن والموافقة/الرفض/الاستلام/الإكمال مع ملاحظات للزبون.
- **المستحقات والتسويات:** العمولات وأوامر الدفع (Payouts) وحالتها.
- **الإشعارات:** إشعارات الوكالة (طلبات جديدة، طلبات إرجاع...).

### 4.3 لوحة الإدارة العليا (ويب `/admin`)

- **لوحة القيادة:** إجمالي المبيعات، صافي عمولة المنصة، عدد الطلبات، طلبات بانتظار التأكيد، أفضل المنتجات والوكالات، تنبيهات المخزون.
- **الطلبات:** كل الطلبات (الرئيسية والفرعية)، تعديل الحالة، الإلغاء.
- **الوكالات:** إضافة وكالة (حساب وكالة + متجر + نسبة عمولة)، تعديل، تفعيل/إيقاف.
- **المنتجات:** مراجعة واعتماد/رفض المنتجات الجديدة، تفعيل/إيقاف، حذف.
- **الكوبونات:** إنشاء وتعديل وحذف (نسبة مئوية أو مبلغ ثابت، حد أدنى للطلب، حد أقصى للخصم، تاريخ صلاحية، حد استخدام).
- **المالية:** العمولات لكل طلب/قطعة، تسجيل دفعات تسوية للوكالات (Payouts) مع تفاصيلها.
- **تقارير المبيعات:** تقارير حسب الفترة (اليوم/الأسبوع/الشهر/مخصص)، المبيعات اليومية، الأكثر مبيعاً (Top Items)، أداء الوكالات والماركات والتصنيفات.
- **الاستبدال والإرجاع:** متابعة كل الطلبات وحالاتها.
- **التصنيفات والماركات:** إدارة كاملة.
- **الإعدادات:** اسم المنصة، رسوم الشحن، حد الشحن المجاني، نسبة العمولة الافتراضية، سياسة الاستبدال والإرجاع، رقم الدعم.
- **الإشعارات:** إشعارات الإدارة.

### 4.4 تطبيق الجوال (Flutter)

شاشات التطبيق:

1. **الرئيسية:** بحث، بانر، تصنيفات، ماركات، قطع مميزة، أحدث القطع، شريط الشحن.
2. **التصنيفات / الماركات:** تبويبان لاستعراض التصنيفات والماركات.
3. **المتجر:** شبكة منتجات + بحث + فلترة ذكية (ماركة/تصنيف/مقاس/لون/سعر) + ترتيب + تحميل المزيد.
4. **المنتج:** معرض صور، ألوان ومقاسات بتوفر فوري، كمية، مفضلة، سياسة الاستبدال، قطع مشابهة، زر الإضافة في الشريط السفلي.
5. **السلة:** تعديل الكميات، الحذف، ملخص الشحن الموحّد، شريط «أضيفي بقيمة كذا لشحن مجاني».
6. **إتمام الطلب (صفحة واحدة):** اختيار عنوان محفوظ أو عنوان جديد + حفظه، طريقة الدفع (عند الاستلام / بطاقة)، كوبون، ملخص، شاشة نجاح برقم الطلب.
7. **تسجيل الدخول / إنشاء حساب.**
8. **حسابي:** بوابة الضيف أو ملف العميل + القوائم.
9. **طلباتي:** قائمة الطلبات مع الحالة والقطع.
10. **تفاصيل الطلب:** تتبّع بصري، طلبات الوكالات (Split Orders)، الملخص، الإلغاء قبل التأكيد، طلب استبدال/إرجاع لكل قطعة مُسلَّمة.
11. **المفضلة، العناوين (إضافة/تعديل/حذف/افتراضي)، الاستبدال والإرجاع، الإشعارات.**

- التطبيق عربي RTL بالكامل (`flutter_localizations` + `ar_SA`).
- السلة تُحفظ محلياً (`SharedPreferences`) وتُرسل للخادم عند إتمام الطلب.
- التبعيات: `http`, `shared_preferences`, `firebase_core`, `firebase_messaging`, `flutter_localizations`.
- التحقق: `flutter analyze` بلا أي مشاكل، و`flutter test` ينجح (6 اختبارات وحدات للنماذج والتنسيق).

### 4.5 SEO للويب

- عرض من الخادم (SSR) وتوليد ثابت مع إعادة توليد دورية (ISR) لصفحات الكتالوج وصفحات المنتج (`revalidate`: 60 ثانية للمنتج، 120–300 ثانية للماركات والتصنيفات والقوائم).
- بيانات وصفية (Title / Description / Open Graph) لكل صفحة منتج وماركة وتصنيف عبر `generateMetadata`.
- `sitemap.xml` ديناميكي يشمل الصفحات العامة والمنتجات والماركات والتصنيفات (`web/src/app/sitemap.ts`).
- `robots.txt` يستثني صفحات الحساب والسلة والدفع ولوحات التحكم (`web/src/app/robots.ts`).

---

## 5. خريطة الـ API المختصرة

| المجموعة | أهم المسارات |
|---|---|
| عام | `GET /api/home`، `GET /api/products` (فلاتر: `brand, category, size, color, min_price, max_price, q, featured, in_stock, store, sort, per_page, page`)، `GET /api/products/{slug}`، `GET /api/brands`، `GET /api/brands/{slug}`، `GET /api/categories`، `GET /api/categories/{slug}`، `GET /api/settings/public`، `POST /api/coupons/validate` |
| المصادقة | `POST /api/auth/register`، `POST /api/auth/login`، `GET /api/auth/me`، `POST /api/auth/logout`، `PUT /api/auth/profile`، `POST /api/auth/change-password` |
| الزبون (يتطلب توكن) | المفضلة `GET /api/favorites`، `POST /api/favorites/{productId}`، `DELETE /api/favorites/{productId}` • العناوين `GET/POST/PUT/DELETE /api/addresses` • الطلبات `GET/POST /api/orders`، `GET /api/orders/{orderNumber}`، `POST /api/orders/{orderNumber}/cancel` • الاستبدال والإرجاع `GET/POST /api/returns` • الإشعارات `GET /api/notifications`، `POST /api/notifications/read-all`، `POST /api/notifications/{id}/read` • أجهزة FCM `POST/DELETE /api/device-tokens` |
| الوكالة (`role:agency`) | `GET /api/agency/dashboard` • المنتجات: `GET/POST/PUT/DELETE /api/agency/products...`، `POST /api/agency/products/{id}/toggle-active`، `POST /api/agency/products/images`، إدارة الخيارات `POST/PUT/PATCH/DELETE /api/agency/products/{productId}/variants...` • الطلبات: `GET /api/agency/orders`، `GET /api/agency/orders/{id}`، `POST /api/agency/orders/{id}/confirm`، `POST /api/agency/orders/{orderId}/items/{itemId}/reject`، `POST /api/agency/orders/{id}/status` • المرتجعات: `GET /api/agency/returns`، `POST /api/agency/returns/{id}/status` • المستحقات: `GET /api/agency/payouts` |
| الإدارة (`role:admin`) | `GET /api/admin/dashboard`، `GET /api/admin/reports/sales` • الوكالات `GET/POST/PUT /api/admin/stores` و`PATCH /api/admin/stores/{id}/status` • المنتجات `GET /api/admin/products`، `PATCH /api/admin/products/{id}/approval`، `PATCH .../toggle-active`، `DELETE ...` • الطلبات `GET /api/admin/orders`، `GET /api/admin/orders/{id}`، `POST /api/admin/orders/{id}/status` • الكوبونات `GET/POST/PUT/DELETE /api/admin/coupons` • المالية `GET /api/admin/commissions`، `GET/POST /api/admin/payments`، `GET /api/admin/payments/{id}` • المرتجعات `GET /api/admin/returns`، `POST /api/admin/returns/{id}/status` • التصنيفات والماركات `GET/POST/PUT/DELETE /api/admin/categories|brands` • الإعدادات `GET/PUT /api/admin/settings` |

المرجع الكامل والدقيق: `backend/routes/api.php`.

### دورة حياة الطلب

1. الزبون يُنشئ الطلب (`POST /api/orders`) → ينشأ **طلب رئيسي** بحالة `pending_confirmation` («قيد التأكيد من الوكالة»).
2. إذا كانت القطع من أكثر من وكالة يُقسَّم الطلب داخلياً إلى **طلبات فرعية** (Split Orders) — طلب لكل وكالة — مع بقاء طلب رئيسي واحد، طرد واحد، ورسوم شحن واحدة.
3. كل وكالة تؤكد طلبها أو ترفض قطعة مع سبب؛ رفض قطعة يُلغيها ويعيد حساب الإجماليات والعمولات، وإذا رُفضت كل القطع يُلغى الطلب.
4. الوكالة تحدّث الحالة: `preparing` ← `at_sorting` (نقطة الفرز الموحّدة) ← `shipped` ← `delivered`؛ حالة الطلب الرئيسي تُشتق تلقائياً من الطلبات الفرعية.
5. عند `delivered` يمكن للزبون طلب **استبدال مقاس** أو **إرجاع** لكل قطعة؛ الوكالة (والإدارة) تدير الطلب: `requested → approved → received → completed` أو `rejected`.
6. تُنشأ **العمولات** لكل قطعة عند التسليم، وتُحتسب **مستحقات الوكالة** = صافي قيمة القطع − العمولة، وتُسجَّل **التسويات المالية** (`payments`) عند الدفع للوكالة.

---

## 6. اختبار الدخان (API)

```powershell
powershell -ExecutionPolicy Bypass -File scripts\smoke-test.ps1
```

يفحص 65 حالة عبر الـ API: الكتالوج والفلاتر والبحث، التسجيل وتسجيل الدخول، المفضلة المتزامنة، العناوين، الكوبونات، إنشاء طلب متعدد الوكالات (تقسيم تلقائي)، صلاحيات الإلغاء، تأكيد الوكالة/رفض قطعة/تجهيز/شحن/تسليم، المرتجعات والاستبدال، العمولات والمستحقات والتسويات، التقارير، الإشعارات، وصلاحيات الأدوار.

> الاختبار **يُضيف بيانات تجريبية** (طلباً، منتجاً باسم «Smoke Test Piece»، مستخدم...) لذا بعد تشغيله أعد تعبئة البيانات النظيفة:
>
> ```powershell
> cd backend
> php artisan migrate:fresh --seed --force
> ```
>
> (يجب إعادة تشغيل أي جلسة مسجلة بعد إعادة التعبئة لأن التوكنات تُحذف.)

---

## 7. ملاحظات مهمة وقيود البيئة الحالية

- **الصور:** جميع المنتجات (24 منتجاً، 37 صورة) والتصنيفات (6 صور) تستخدم الآن **صوراً فوتوغرافية حقيقية** بمقاس موحّد 900×1200 في `backend/storage/app/public/products/` و`backend/storage/app/public/categories/` (تُخدَم عبر `APP_URL/storage/...`). 16 منتجاً لها معرض من صورتين (تظهر المصغّرات في صفحة المنتج وتُعرض بسحب في تطبيق الجوال). المصادر والتراخيص في [`IMAGE_CREDITS.md`](IMAGE_CREDITS.md) — صور تجريبية للعرض قد تختلف عن وصف المنتج، ويُستحسن استبدالها بصور الوكالات الحقيقية عبر لوحة الوكالة (`POST /api/agency/products/images`). في `home` تُستخدم صورة التصنيف من لوحة الإدارة (`categories.image`) أو أول صورة منتج تلقائياً، مع بديل SVG أنيق في `resolveImage()` إن لم تتوفر أي صورة. أضفنا أيضاً أيقونة الموقع `web/src/app/icon.svg` (اختفاء خطأ 404 للـ favicon)، وقسم **«تسوّقي الإطلالة»** في الصفحة الرئيسية وبطاقات تصنيفات بصور حقيقية.
- **الإشعارات الفورية (FCM):** جميع الإشعارات تُحفظ دائماً في قاعدة البيانات وتظهر داخل الموقع والتطبيق (جرس الإشعارات + صفحة الإشعارات). إرسال Push عبر Firebase يعمل تلقائياً عند توفّر:
  - في الخادم (`backend/.env`): `FCM_CREDENTIALS_PATH=/path/to/service-account.json` و`FCM_PROJECT_ID=...` (إرسال HTTP v1).
  - في تطبيق الجوال: `google-services.json` داخل `mobile/android/app/` وتهيئة `Firebase.initializeApp()` (أو `flutterfire configure`). بدونها يُتجاهل تهيئة Firebase بصمت ويعمل التطبيق بشكل طبيعي.
- **الدفع الإلكتروني:** خيار «بطاقة مدى/فيزا/ماستركارد» مُحاكى بالكامل (لا تُخصم مبالغ حقيقية ولا توجد بوابة دفع مربوطة): تُسجَّل عملية دفع ناجحة ويُعلَّم الطلب كمدفوع. خيار «الدفع عند الاستلام» يُعلَّم مدفوعاً عند التسليم. لربط بوابة حقيقية أضف تكاملاً في `OrderService` / `AdminFinanceController`.
- **MySQL المحلي:** نسخة التطوير تعمل على المنفذ 3307 بمجلد بيانات مؤقت (`%LOCALAPPDATA%\Temp\opencode\fashion_souk_mysql`) بصلاحية root بدون كلمة مرور — مناسبة للتطوير فقط. لا تستخدم `.mysql/` في جذر المشروع (غير قابلة للاستخدام).
- **حسابات الوكالات والإدارة** تُدار من لوحة الإدارة؛ لا يوجد تسجيل عام إلا للزبائن. تطبيق الجوال مخصص لتجربة الزبون، ولوحات الوكالة والإدارة عبر الويب.
- **بناء APK:** لم يتم التحقق من بناء APK في هذه البيئة بسبب عدم قبول تراخيص Android SDK (`flutter doctor` يوصي بتشغيل `flutter doctor --android-licenses` وتثبيت `cmdline-tools`). كود التطبيق يجتاز `flutter analyze` و`flutter test` بالكامل.

---

## 8. استكشاف الأخطاء

| المشكلة | الحل |
|---|---|
| `EPERM` أو فشل `next build` | أوقف أي `next dev`/`next start` يعمل، احذف `web\.next`، ثم `npm run build` |
| المنفذ 3000/8000/3307 مشغول | السكربتات تتجاهل التشغيل إذا كان المنفذ يستمع؛ لمعرفة العملية: `Get-NetTCPConnection -LocalPort 3000` |
| API لا يرى قاعدة البيانات | تأكد من تشغيل MySQL على 3307: `powershell -File scripts\start-mysql.ps1` ثم راجع `backend\.env` |
| صفحة الويب تعرض بيانات فارغة | تأكد من `NEXT_PUBLIC_API_URL` في `web\.env.local` وأن الـ API يعمل، ثم أعد البناء إن غيّرت المتغير |
| تطبيق الجوال لا يتصل | على المحاكي استخدم `10.0.2.2` وليس `127.0.0.1`؛ على جهاز حقيقي استخدم IP الحاسوب على الشبكة نفسها |
| PowerShell يفسد النصوص العربية في الأوامر | السكربتات المرفقة ASCII فقط؛ للنصوص العربية استخدم ملفات UTF-8 أو واجهة الويب |
| الصور لا تظهر | نفّذ `php artisan storage:link` داخل `backend` وتأكد أن `APP_URL=http://127.0.0.1:8000` |

---

## 9. خارطة الطريق (كما في الوثيقة)

1. **MVP (منجَز في هذا المستودع):** متجر الويب، API، لوحة الوكالة، لوحة الإدارة، الطلبات المقسّمة، الشحن الموحّد، الكوبونات، المفضلة المتزامنة، التتبع البصري، الاستبدال والإرجاع، الإشعارات، تقارير المبيعات.
2. **المرحلة التجريبية (Pilot):** ربط بوابة دفع حقيقية، ربط شركة شحن، رفع صور احترافية، Firebase مفعّل، مراقبة وتحليلات.
3. **تطبيق الجوال:** التطبيق جاهز وظيفياً في `mobile/` ويتبقى فقط إضافة إعدادات Firebase وبناء نسخ التوزيع (APK / App Store) بعد قبول تراخيص Android SDK.
#   E - m a r k e t p l a c e  
 