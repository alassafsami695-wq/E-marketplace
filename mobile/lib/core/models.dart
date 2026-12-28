import 'api_client.dart';

/* ============================== أدوات التحويل ============================== */

double asDouble(dynamic v, [double fallback = 0]) {
  if (v is num) return v.toDouble();
  if (v is String) return double.tryParse(v) ?? fallback;
  return fallback;
}

double? asDoubleOrNull(dynamic v) {
  if (v == null) return null;
  if (v is num) return v.toDouble();
  if (v is String) return double.tryParse(v);
  return null;
}

int asInt(dynamic v, [int fallback = 0]) {
  if (v is int) return v;
  if (v is num) return v.toInt();
  if (v is String) return int.tryParse(v) ?? fallback;
  return fallback;
}

int? asIntOrNull(dynamic v) {
  if (v == null) return null;
  if (v is int) return v;
  if (v is num) return v.toInt();
  if (v is String) return int.tryParse(v);
  return null;
}

String asString(dynamic v, [String fallback = '']) {
  if (v == null) return fallback;
  return v.toString();
}

String? asStringOrNull(dynamic v) {
  if (v == null) return null;
  final s = v.toString();
  return s.isEmpty ? null : s;
}

bool asBool(dynamic v, [bool fallback = false]) {
  if (v is bool) return v;
  if (v is num) return v != 0;
  if (v is String) return v == '1' || v.toLowerCase() == 'true';
  return fallback;
}

List<Map<String, dynamic>> asMapList(dynamic v) {
  if (v is List) {
    return v.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
  }
  return const [];
}

Map<String, dynamic> asMap(dynamic v) {
  if (v is Map) return Map<String, dynamic>.from(v);
  return <String, dynamic>{};
}

DateTime? parseDate(dynamic v) {
  if (v == null) return null;
  return DateTime.tryParse(v.toString())?.toLocal();
}

/* ============================== الماركة والتصنيف ============================== */

class Brand {
  Brand({required this.id, required this.name, required this.slug, this.logo, this.description, this.isFeatured = false, this.productsCount = 0});

  factory Brand.fromJson(Map<String, dynamic> json) => Brand(
        id: asInt(json['id']),
        name: asString(json['name']),
        slug: asString(json['slug']),
        logo: asStringOrNull(json['logo']),
        description: asStringOrNull(json['description']),
        isFeatured: asBool(json['is_featured']),
        productsCount: asInt(json['products_count']),
      );

  final int id;
  final String name;
  final String slug;
  final String? logo;
  final String? description;
  final bool isFeatured;
  final int productsCount;
}

class Category {
  Category({required this.id, required this.name, required this.slug, this.image, this.sortOrder = 0, this.productsCount = 0});

  factory Category.fromJson(Map<String, dynamic> json) => Category(
        id: asInt(json['id']),
        name: asString(json['name']),
        slug: asString(json['slug']),
        image: asStringOrNull(json['image']),
        sortOrder: asInt(json['sort_order']),
        productsCount: asInt(json['products_count']),
      );

  final int id;
  final String name;
  final String slug;
  final String? image;
  final int sortOrder;
  final int productsCount;
}

class StoreRef {
  StoreRef({required this.id, required this.name, required this.slug, this.city});

  factory StoreRef.fromJson(Map<String, dynamic> json) => StoreRef(
        id: asInt(json['id']),
        name: asString(json['name']),
        slug: asString(json['slug']),
        city: asStringOrNull(json['city']),
      );

  final int id;
  final String name;
  final String slug;
  final String? city;
}

/* ============================== المنتجات والخيارات ============================== */

class Variant {
  Variant({
    required this.id,
    required this.productId,
    required this.size,
    required this.color,
    this.colorHex,
    this.sku,
    this.priceOverride,
    required this.price,
    required this.stockQuantity,
    required this.isAvailable,
    required this.isPurchasable,
    required this.statusLabel,
  });

  factory Variant.fromJson(Map<String, dynamic> json) => Variant(
        id: asInt(json['id']),
        productId: asInt(json['product_id']),
        size: asString(json['size']),
        color: asString(json['color']),
        colorHex: asStringOrNull(json['color_hex']),
        sku: asStringOrNull(json['sku']),
        priceOverride: asDoubleOrNull(json['price_override']),
        price: asDouble(json['price']),
        stockQuantity: asInt(json['stock_quantity']),
        isAvailable: asBool(json['is_available'], true),
        isPurchasable: asBool(json['is_purchasable']),
        statusLabel: asString(json['status_label']),
      );

  final int id;
  final int productId;
  final String size;
  final String color;
  final String? colorHex;
  final String? sku;
  final double? priceOverride;
  final double price;
  final int stockQuantity;
  final bool isAvailable;
  final bool isPurchasable;
  final String statusLabel;
}

class Product {
  Product({
    required this.id,
    required this.name,
    required this.slug,
    this.description,
    required this.price,
    this.compareAtPrice,
    required this.minPrice,
    required this.images,
    required this.isFeatured,
    required this.inStock,
    required this.availableColors,
    required this.availableSizes,
    this.brand,
    this.category,
    this.store,
    required this.variants,
  });

  factory Product.fromJson(Map<String, dynamic> json) => Product(
        id: asInt(json['id']),
        name: asString(json['name']),
        slug: asString(json['slug']),
        description: asStringOrNull(json['description']),
        price: asDouble(json['price']),
        compareAtPrice: asDoubleOrNull(json['compare_at_price']),
        minPrice: asDouble(json['min_price'], asDouble(json['price'])),
        images: ((json['images'] as List?) ?? const []).map((e) => asString(e)).where((e) => e.isNotEmpty).toList(),
        isFeatured: asBool(json['is_featured']),
        inStock: asBool(json['in_stock']),
        availableColors: asMapList(json['available_colors'])
            .map((c) => ProductColor(name: asString(c['name']), hex: asStringOrNull(c['hex'])))
            .where((c) => c.name.isNotEmpty)
            .toList(),
        availableSizes: ((json['available_sizes'] as List?) ?? const []).map((e) => asString(e)).where((e) => e.isNotEmpty).toList(),
        brand: json['brand'] is Map ? Brand.fromJson(asMap(json['brand'])) : null,
        category: json['category'] is Map ? Category.fromJson(asMap(json['category'])) : null,
        store: json['store'] is Map ? StoreRef.fromJson(asMap(json['store'])) : null,
        variants: asMapList(json['variants']).map(Variant.fromJson).toList(),
      );

  final int id;
  final String name;
  final String slug;
  final String? description;
  final double price;
  final double? compareAtPrice;
  final double minPrice;
  final List<String> images;
  final bool isFeatured;
  final bool inStock;
  final List<ProductColor> availableColors;
  final List<String> availableSizes;
  final Brand? brand;
  final Category? category;
  final StoreRef? store;
  final List<Variant> variants;

  String get image => images.isNotEmpty ? images.first : '';
}

class ProductColor {
  ProductColor({required this.name, this.hex});
  final String name;
  final String? hex;
}

class ProductDetailData {
  ProductDetailData({required this.product, required this.related, required this.sizeExchangePolicy, this.sellerTrust = const {}});

  factory ProductDetailData.fromJson(Map<String, dynamic> json) => ProductDetailData(
        product: Product.fromJson(asMap(json['product'])),
        related: asMapList(json['related']).map(Product.fromJson).toList(),
        sizeExchangePolicy: asString(json['size_exchange_policy']),
        sellerTrust: asMap(json['seller_trust']),
      );

  final Product product;
  final List<Product> related;
  final Map<String, dynamic> sellerTrust;
  final String sizeExchangePolicy;
}

/* ============================== الصفحات المنزلية والإعدادات ============================== */

class PublicSettings {
  PublicSettings({this.platformName = 'خَيْط', this.shippingFee = 25, this.freeShippingThreshold = 500, this.sizeExchangePolicy = '', this.supportPhone = ''});

  factory PublicSettings.fromJson(Map<String, dynamic> json) => PublicSettings(
        platformName: asString(json['platform_name'], 'خَيْط'),
        shippingFee: asDouble(json['shipping_fee'], 25),
        freeShippingThreshold: asDouble(json['free_shipping_threshold'], 500),
        sizeExchangePolicy: asString(json['size_exchange_policy']),
        supportPhone: asString(json['support_phone']),
      );

  final String platformName;
  final double shippingFee;
  final double freeShippingThreshold;
  final String sizeExchangePolicy;
  final String supportPhone;
}

class HomeData {
  HomeData({required this.featured, required this.newest, required this.brands, required this.categories, required this.settings});

  factory HomeData.fromJson(Map<String, dynamic> data) => HomeData(
        featured: asMapList(data['featured']).map(Product.fromJson).toList(),
        newest: asMapList(data['newest']).map(Product.fromJson).toList(),
        brands: asMapList(data['brands']).map(Brand.fromJson).toList(),
        categories: asMapList(data['categories']).map(Category.fromJson).toList(),
        settings: PublicSettings.fromJson(asMap(data['settings'])),
      );

  final List<Product> featured;
  final List<Product> newest;
  final List<Brand> brands;
  final List<Category> categories;
  final PublicSettings settings;
}

class Paged<T> {
  Paged({required this.items, required this.currentPage, required this.lastPage, required this.total});
  final List<T> items;
  final int currentPage;
  final int lastPage;
  final int total;
  bool get hasMore => currentPage < lastPage;
}

/* ============================== المستخدم والعناوين ============================== */

class AppUser {
  AppUser({required this.id, required this.name, required this.email, this.phone, required this.role});

  factory AppUser.fromJson(Map<String, dynamic> json) => AppUser(
        id: asInt(json['id']),
        name: asString(json['name']),
        email: asString(json['email']),
        phone: asStringOrNull(json['phone']),
        role: asString(json['role'], 'customer'),
      );

  final int id;
  final String name;
  final String email;
  final String? phone;
  final String role;
}

class Address {
  Address({
    required this.id,
    this.label,
    required this.recipientName,
    required this.phone,
    required this.city,
    this.district,
    required this.streetAddress,
    this.buildingDetails,
    required this.isDefault,
  });

  factory Address.fromJson(Map<String, dynamic> json) => Address(
        id: asInt(json['id']),
        label: asStringOrNull(json['label']),
        recipientName: asString(json['recipient_name']),
        phone: asString(json['phone']),
        city: asString(json['city']),
        district: asStringOrNull(json['district']),
        streetAddress: asString(json['street_address']),
        buildingDetails: asStringOrNull(json['building_details']),
        isDefault: asBool(json['is_default']),
      );

  final int id;
  final String? label;
  final String recipientName;
  final String phone;
  final String city;
  final String? district;
  final String streetAddress;
  final String? buildingDetails;
  final bool isDefault;

  String get summary => [city, district, streetAddress].where((e) => e != null && e.isNotEmpty).join(' — ');
}

/* ============================== الطلبات ============================== */

class OrderStep {
  OrderStep({required this.key, required this.label, required this.reached, this.at});

  factory OrderStep.fromJson(Map<String, dynamic> json) => OrderStep(
        key: asString(json['key']),
        label: asString(json['label']),
        reached: asBool(json['reached']),
        at: parseDate(json['at']),
      );

  final String key;
  final String label;
  final bool reached;
  final DateTime? at;
}

class OrderItem {
  OrderItem({
    required this.id,
    required this.orderId,
    required this.productId,
    required this.variantId,
    required this.productName,
    required this.productSlug,
    this.brandName,
    required this.size,
    required this.color,
    this.image,
    required this.unitPrice,
    required this.quantity,
    required this.lineTotal,
    required this.status,
    required this.statusLabel,
    this.rejectionReason,
    this.hasReturnRequest = false,
  });

  factory OrderItem.fromJson(Map<String, dynamic> json) => OrderItem(
        id: asInt(json['id']),
        orderId: asInt(json['order_id']),
        productId: asInt(json['product_id']),
        variantId: asInt(json['variant_id']),
        productName: asString(json['product_name']),
        productSlug: asString(json['product_slug']),
        brandName: asStringOrNull(json['brand_name']),
        size: asString(json['size']),
        color: asString(json['color']),
        image: asStringOrNull(json['image']),
        unitPrice: asDouble(json['unit_price']),
        quantity: asInt(json['quantity'], 1),
        lineTotal: asDouble(json['line_total']),
        status: asString(json['status']),
        statusLabel: asString(json['status_label']),
        rejectionReason: asStringOrNull(json['rejection_reason']),
        hasReturnRequest: asBool(json['has_return_request']),
      );

  final int id;
  final int orderId;
  final int productId;
  final int variantId;
  final String productName;
  final String productSlug;
  final String? brandName;
  final String size;
  final String color;
  final String? image;
  final double unitPrice;
  final int quantity;
  final double lineTotal;
  final String status;
  final String statusLabel;
  final String? rejectionReason;
  final bool hasReturnRequest;
}

class OrderHistory {
  OrderHistory({required this.status, required this.statusLabel, this.note, this.createdAt});

  factory OrderHistory.fromJson(Map<String, dynamic> json) => OrderHistory(
        status: asString(json['status']),
        statusLabel: asString(json['status_label']),
        note: asStringOrNull(json['note']),
        createdAt: parseDate(json['created_at']),
      );

  final String status;
  final String statusLabel;
  final String? note;
  final DateTime? createdAt;
}

class Order {
  Order({
    required this.id,
    required this.orderNumber,
    required this.isMaster,
    required this.isSplit,
    required this.status,
    required this.statusLabel,
    required this.paymentMethod,
    required this.paymentMethodLabel,
    required this.paymentStatusLabel,
    required this.itemsSubtotal,
    required this.discountTotal,
    required this.shippingTotal,
    required this.total,
    this.couponCode,
    required this.shippingName,
    required this.shippingPhone,
    required this.shippingCity,
    this.shippingDistrict,
    required this.shippingAddress,
    this.notes,
    this.cancelReason,
    required this.createdAt,
    required this.steps,
    required this.canCancel,
    this.canRequestReturn = false,
    this.inspectionEndsAt,
    this.buyerAccepted = false,
    this.dispute = const {},
    this.walletPaid = 0,
    this.store,
    required this.items,
    required this.children,
    required this.histories,
    required this.returnRequests,
  });

  factory Order.fromJson(Map<String, dynamic> json) => Order(
        id: asInt(json['id']),
        orderNumber: asString(json['order_number']),
        isMaster: asBool(json['is_master']),
        isSplit: asBool(json['is_split']),
        status: asString(json['status']),
        statusLabel: asString(json['status_label']),
        paymentMethod: asString(json['payment_method']),
        paymentMethodLabel: asString(json['payment_method_label']),
        paymentStatusLabel: asString(json['payment_status_label']),
        itemsSubtotal: asDouble(json['items_subtotal']),
        discountTotal: asDouble(json['discount_total']),
        shippingTotal: asDouble(json['shipping_total']),
        total: asDouble(json['total']),
        couponCode: asStringOrNull(json['coupon_code']),
        shippingName: asString(asMap(json['shipping'])['name']),
        shippingPhone: asString(asMap(json['shipping'])['phone']),
        shippingCity: asString(asMap(json['shipping'])['city']),
        shippingDistrict: asStringOrNull(asMap(json['shipping'])['district']),
        shippingAddress: asString(asMap(json['shipping'])['address']),
        notes: asStringOrNull(json['notes']),
        cancelReason: asStringOrNull(json['cancel_reason']),
        createdAt: parseDate(json['created_at']),
        steps: asMapList(json['steps']).map(OrderStep.fromJson).toList(),
        canCancel: asBool(json['can_cancel']),
        canRequestReturn: asBool(json['can_request_return']),
        inspectionEndsAt: parseDate(json['inspection_ends_at']),
        buyerAccepted: json['buyer_accepted_at'] != null,
        dispute: asMap(json['dispute']),
        walletPaid: asDouble(json['wallet_paid']),
        store: json['store'] is Map ? StoreRef.fromJson(asMap(json['store'])) : null,
        items: asMapList(json['items']).map(OrderItem.fromJson).toList(),
        children: asMapList(json['children']).map(Order.fromJson).toList(),
        histories: asMapList(json['histories']).map(OrderHistory.fromJson).toList(),
        returnRequests: asMapList(json['return_requests']).map(ReturnRequest.fromJson).toList(),
      );

  final int id;
  final String orderNumber;
  final bool isMaster;
  final bool isSplit;
  final String status;
  final String statusLabel;
  final String paymentMethod;
  final String paymentMethodLabel;
  final String paymentStatusLabel;
  final double itemsSubtotal;
  final double discountTotal;
  final double shippingTotal;
  final double total;
  final String? couponCode;
  final String shippingName;
  final String shippingPhone;
  final String shippingCity;
  final String? shippingDistrict;
  final String shippingAddress;
  final String? notes;
  final String? cancelReason;
  final DateTime? createdAt;
  final List<OrderStep> steps;
  final bool canCancel;
  final bool canRequestReturn;
  final DateTime? inspectionEndsAt;
  final bool buyerAccepted;
  final Map<String, dynamic> dispute;
  final double walletPaid;
  final StoreRef? store;
  final List<OrderItem> items;
  final List<Order> children;
  final List<OrderHistory> histories;
  final List<ReturnRequest> returnRequests;

  /// كل القطع في الطلب (مباشرة أو ضمن الطلبات الفرعية عند تعدد الوكالات).
  List<OrderItem> get allItems => items.isNotEmpty ? items : children.expand((c) => c.items).toList();
}

/* ============================== الاستبدال والإرجاع ============================== */

class ReturnRequest {
  ReturnRequest({
    required this.id,
    required this.reference,
    required this.orderId,
    this.orderNumber,
    required this.type,
    required this.typeLabel,
    required this.reason,
    this.reasonLabel,
    this.inspectionStatus,
    this.refundAmount = 0,
    this.requestedSize,
    required this.status,
    required this.statusLabel,
    this.agencyNote,
    this.adminNote,
    this.productName,
    this.itemSize,
    this.itemColor,
    this.itemImage,
    this.storeName,
    required this.createdAt,
  });

  factory ReturnRequest.fromJson(Map<String, dynamic> json) {
    final item = asMap(json['item']);
    return ReturnRequest(
      id: asInt(json['id']),
      reference: asString(json['reference']),
      orderId: asInt(json['order_id']),
      orderNumber: asStringOrNull(json['customer_order_number'] ?? json['order_number']),
      type: asString(json['type']),
      typeLabel: asString(json['type_label']),
      reason: asString(json['reason']),
      reasonLabel: asStringOrNull(json['reason_label']),
      inspectionStatus: asStringOrNull(json['inspection_status']),
      refundAmount: asDouble(json['refund_amount']),
      requestedSize: asStringOrNull(json['requested_size']),
      status: asString(json['status']),
      statusLabel: asString(json['status_label']),
      agencyNote: asStringOrNull(json['agency_note']),
      adminNote: asStringOrNull(json['admin_note']),
      productName: item.isEmpty ? null : asStringOrNull(item['product_name']),
      itemSize: item.isEmpty ? null : asStringOrNull(item['size']),
      itemColor: item.isEmpty ? null : asStringOrNull(item['color']),
      itemImage: item.isEmpty ? null : asStringOrNull(item['image']),
      storeName: json['store'] is Map ? asStringOrNull(asMap(json['store'])['name']) : null,
      createdAt: parseDate(json['created_at']),
    );
  }

  final int id;
  final String reference;
  final int orderId;
  final String? orderNumber;
  final String type;
  final String typeLabel;
  final String reason;
  final String? reasonLabel;
  final String? inspectionStatus;
  final double refundAmount;

  String? get inspectionLabel => switch (inspectionStatus) {
    'pending' => 'بانتظار الفحص',
    'passed' => 'اجتاز الفحص',
    'failed' => 'لم يجتز الفحص',
    _ => null,
  };
  final String? requestedSize;
  final String status;
  final String statusLabel;
  final String? agencyNote;
  final String? adminNote;
  final String? productName;
  final String? itemSize;
  final String? itemColor;
  final String? itemImage;
  final String? storeName;
  final DateTime? createdAt;
}

/* ============================== الإشعارات ============================== */

class AppNotification {
  AppNotification({required this.id, required this.title, required this.body, this.url, this.readAt, this.createdAt});

  factory AppNotification.fromJson(Map<String, dynamic> json) => AppNotification(
        id: asString(json['id']),
        title: asString(json['title']),
        body: asString(json['body']),
        url: asStringOrNull(json['url']),
        readAt: parseDate(json['read_at']),
        createdAt: parseDate(json['created_at']),
      );

  final String id;
  final String title;
  final String body;
  final String? url;
  final DateTime? readAt;
  final DateTime? createdAt;

  bool get isUnread => readAt == null;
}

/* ============================== الكوبون ============================== */

class CouponValidation {
  CouponValidation({required this.valid, required this.discount, required this.message, this.code});

  factory CouponValidation.fromJson(Map<String, dynamic> json) => CouponValidation(
        valid: asBool(json['valid']),
        discount: asDouble(json['discount']),
        message: asString(json['message']),
        code: json['coupon'] is Map ? asStringOrNull(asMap(json['coupon'])['code']) : null,
      );

  final bool valid;
  final double discount;
  final String message;
  final String? code;
}

/* ============================== السلة ============================== */

class CartLine {
  CartLine({
    required this.variantId,
    required this.productId,
    required this.slug,
    required this.name,
    required this.brand,
    required this.image,
    required this.size,
    required this.color,
    required this.price,
    required this.maxStock,
    this.storeName,
    this.qty = 1,
  });

  factory CartLine.fromJson(Map<String, dynamic> json) => CartLine(
        variantId: asInt(json['variantId']),
        productId: asInt(json['productId']),
        slug: asString(json['slug']),
        name: asString(json['name']),
        brand: asString(json['brand']),
        image: asString(json['image']),
        size: asString(json['size']),
        color: asString(json['color']),
        price: asDouble(json['price']),
        maxStock: asInt(json['maxStock'], 20),
        storeName: asStringOrNull(json['storeName']),
        qty: asInt(json['qty'], 1),
      );

  final int variantId;
  final int productId;
  final String slug;
  final String name;
  final String brand;
  final String? image;
  final String size;
  final String color;
  double price;
  final int maxStock;
  final String? storeName;
  int qty;

  double get lineTotal => price * qty;
  String get imageUrl => resolveApiUrl(image);

  Map<String, dynamic> toJson() => {
        'variantId': variantId,
        'productId': productId,
        'slug': slug,
        'name': name,
        'brand': brand,
        'image': image,
        'size': size,
        'color': color,
        'price': price,
        'maxStock': maxStock,
        'storeName': storeName,
        'qty': qty,
      };
}

