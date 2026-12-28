import 'package:flutter_test/flutter_test.dart';

import 'package:fashion_souk_mobile/core/format.dart';
import 'package:fashion_souk_mobile/core/models.dart';

void main() {
  test('formatSyp formats whole and decimal amounts', () {
    expect(formatSyp(150), '150 ل.س');
    expect(formatSyp(1250.5), '1,250.50 ل.س');
    expect(formatSyp(0), '0 ل.س');
  });

  test('discountPercent computes rounded percentage only when compare price is higher', () {
    expect(discountPercent(300, 400), '25%');
    expect(discountPercent(400, 400), '');
    expect(discountPercent(400, null), '');
    expect(discountPercent(450, 400), '');
  });

  test('Product parses API payload with variants, brand and store', () {
    final product = Product.fromJson({
      'id': 7,
      'name': 'فستان سهرة',
      'slug': 'evening-dress',
      'price': '350.00',
      'compare_at_price': '420.00',
      'min_price': '350.00',
      'images': ['http://127.0.0.1:8000/storage/products/a.svg'],
      'in_stock': true,
      'brand': {'id': 1, 'name': '440', 'slug': '440'},
      'store': {'id': 2, 'name': 'وكالة الأناقة', 'slug': 'elegance', 'city': 'دمشق'},
      'variants': [
        {'id': 11, 'product_id': 7, 'size': 'M', 'color': 'أسود', 'stock_quantity': 3, 'is_available': true, 'is_purchasable': true, 'price': '350.00'},
        {'id': 12, 'product_id': 7, 'size': 'L', 'color': 'أسود', 'stock_quantity': 0, 'is_available': true, 'is_purchasable': false, 'price': '350.00'},
      ],
    });

    expect(product.name, 'فستان سهرة');
    expect(product.brand?.name, '440');
    expect(product.store?.city, 'دمشق');
    expect(product.variants.length, 2);
    expect(product.variants.first.isPurchasable, isTrue);
    expect(product.variants.last.isPurchasable, isFalse);
    expect(product.image, contains('/storage/products/a.svg'));
  });

  test('CartLine round-trips through JSON', () {
    final line = CartLine(
      variantId: 11,
      productId: 7,
      slug: 'evening-dress',
      name: 'فستان سهرة',
      brand: '440',
      image: 'http://127.0.0.1:8000/storage/products/a.svg',
      size: 'M',
      color: 'أسود',
      price: 350,
      maxStock: 3,
      storeName: 'وكالة الأناقة',
      qty: 2,
    );
    final restored = CartLine.fromJson(line.toJson());
    expect(restored.variantId, 11);
    expect(restored.qty, 2);
    expect(restored.lineTotal, 700);
    expect(restored.maxStock, 3);
  });

  test('Order parses status steps and nested children', () {
    final order = Order.fromJson({
      'id': 1,
      'order_number': 'FS-260101-ABCD',
      'is_master': true,
      'is_split': true,
      'status': 'pending_confirmation',
      'status_label': 'قيد التأكيد من الوكالة',
      'payment_method': 'cod',
      'payment_method_label': 'الدفع عند الاستلام',
      'payment_status_label': 'غير مدفوع',
      'items_subtotal': '350.00',
      'discount_total': '0.00',
      'shipping_total': '25.00',
      'total': '375.00',
      'shipping': {'name': 'نورة', 'phone': '0500000000', 'city': 'دمشق', 'address': 'حي العليا'},
      'created_at': '2026-01-01T10:00:00+03:00',
      'can_cancel': true,
      'steps': [
        {'key': 'pending_confirmation', 'label': 'قيد التأكيد من الوكالة', 'reached': true, 'at': '2026-01-01T10:00:00+03:00'},
        {'key': 'confirmed', 'label': 'تم تأكيد الطلب', 'reached': false, 'at': null},
      ],
      'items': [],
      'children': [
        {
          'id': 2,
          'order_number': 'FS-260101-ABCD-1',
          'is_master': false,
          'is_split': false,
          'status': 'pending_confirmation',
          'status_label': 'قيد التأكيد من الوكالة',
          'payment_method': 'cod',
          'payment_method_label': 'الدفع عند الاستلام',
          'payment_status_label': 'غير مدفوع',
          'items_subtotal': '350.00',
          'discount_total': '0.00',
          'shipping_total': '0.00',
          'total': '350.00',
          'shipping': {'name': 'نورة', 'phone': '0500000000', 'city': 'دمشق', 'address': 'حي العليا'},
          'store': {'id': 2, 'name': 'وكالة الأناقة', 'slug': 'elegance'},
          'items': [
            {
              'id': 5,
              'order_id': 2,
              'product_id': 7,
              'variant_id': 11,
              'product_name': 'فستان سهرة',
              'product_slug': 'evening-dress',
              'size': 'M',
              'color': 'أسود',
              'unit_price': '350.00',
              'quantity': 1,
              'line_total': '350.00',
              'status': 'pending',
              'status_label': 'قيد الانتظار',
            }
          ],
          'children': [],
          'histories': [],
          'return_requests': [],
        }
      ],
      'histories': [],
      'return_requests': [],
    });

    expect(order.orderNumber, 'FS-260101-ABCD');
    expect(order.canCancel, isTrue);
    expect(order.isSplit, isTrue);
    expect(order.steps.length, 2);
    expect(order.allItems.length, 1);
    expect(order.allItems.first.productName, 'فستان سهرة');
    expect(order.children.first.store?.name, 'وكالة الأناقة');
  });

  test('asMapList and asInt handle missing or nullable API values', () {
    expect(asMapList(null), isEmpty);
    expect(asInt('42'), 42);
    expect(asInt(null, 7), 7);
    expect(asDouble('19.50'), 19.5);
    expect(asBool(1), isTrue);
    expect(asStringOrNull(''), isNull);
  });
}
