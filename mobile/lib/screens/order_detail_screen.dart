import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import '../widgets/store_app_bar.dart';
import '../widgets/order_protection.dart';
import 'product_screen.dart';

/// تفاصيل الطلب وتتبّعه بصرياً، مع إمكانية الإلغاء (قبل تأكيد الوكالة)
/// وطلب الاستبدال أو الإرجاع للقطع المُسلَّمة.
class OrderDetailScreen extends StatefulWidget {
  const OrderDetailScreen({super.key, required this.orderNumber});

  final String orderNumber;

  @override
  State<OrderDetailScreen> createState() => _OrderDetailScreenState();
}

class _OrderDetailScreenState extends State<OrderDetailScreen> {
  Order? _order;
  bool _loading = true;
  String? _error;
  bool _cancelling = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    final state = AppScope.of(context);
    try {
      final res = await state.api.get('/orders/${Uri.encodeComponent(widget.orderNumber)}');
      if (!mounted) return;
      setState(() {
        _order = Order.fromJson(asMap(res['data']));
        _loading = false;
        _error = null;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  Future<void> _cancelOrder() async {
    final order = _order;
    if (order == null || _cancelling) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('إلغاء الطلب', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
        content: Text('هل تريد إلغاء الطلب ${order.orderNumber}؟ يمكن الإلغاء فقط ما دام الطلب «قيد التأكيد من الوكالة».', style: const TextStyle(height: 1.8, fontSize: 13.5)),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('تراجع')),
          TextButton(onPressed: () => Navigator.of(ctx).pop(true), child: const Text('تأكيد الإلغاء', style: TextStyle(color: AppColors.red))),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() => _cancelling = true);
    try {
      final res = await AppScope.of(context).api.post('/orders/${Uri.encodeComponent(order.orderNumber)}/cancel');
      if (!mounted) return;
      setState(() {
        _order = Order.fromJson(asMap(res['data']));
        _cancelling = false;
      });
      showAppSnack(context, 'تم إلغاء الطلب بنجاح');
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _cancelling = false);
      showAppSnack(context, e.message, error: true);
    }
  }

  Future<void> _openReturnSheet(OrderItem item) async {
    final done = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.warmWhite,
      builder: (_) => _ReturnSheet(item: item),
    );
    if (done == true && mounted) {
      showAppSnack(context, 'تم إرسال طلب الاستبدال/الإرجاع بنجاح وستصلك التحديثات.');
      await _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    final order = _order;
    return Scaffold(
      appBar: StoreAppBar(title: 'تفاصيل الطلب'),
      body: _loading
          ? const LoadingView()
          : _error != null || order == null
              ? ErrorRetry(message: _error ?? 'تعذّر تحميل الطلب', onRetry: _load)
              : RefreshIndicator(
                  color: AppColors.accent,
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
                    children: [
                      _OrderHeader(order: order),
                      const SizedBox(height: 12),

                      // ------------------------------ Visual tracking ------------------------------
                      AppCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Row(
                              children: [
                                Icon(Icons.route_outlined, size: 20, color: AppColors.accent),
                                SizedBox(width: 8),
                                Text('تتبّع الطلب', style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900)),
                              ],
                            ),
                            const SizedBox(height: 14),
                            if (order.status == 'cancelled')
                              Container(
                                margin: const EdgeInsets.only(bottom: 12),
                                padding: const EdgeInsets.all(11),
                                decoration: BoxDecoration(color: AppColors.redSoft, borderRadius: BorderRadius.circular(12)),
                                child: Text(
                                  'تم إلغاء هذا الطلب${order.cancelReason != null && order.cancelReason!.isNotEmpty ? ' — السبب: ${order.cancelReason}' : ''}',
                                  style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: AppColors.red, height: 1.6),
                                ),
                              ),
                            if (order.status == 'pending_confirmation')
                              Container(
                                margin: const EdgeInsets.only(bottom: 14),
                                padding: const EdgeInsets.all(11),
                                decoration: BoxDecoration(color: AppColors.amberSoft, borderRadius: BorderRadius.circular(12)),
                                child: const Text(
                                  'الطلب الآن «قيد التأكيد من الوكالة». بمجرد تأكيد توفر القطع يبدأ التجهيز، ويمكنك إلغاء الطلب مجاناً قبل التأكيد.',
                                  style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: AppColors.amber, height: 1.7),
                                ),
                              ),
                            OrderTimeline(steps: order.steps, cancelled: order.status == 'cancelled'),
                            if (order.status == 'delivered') ...[
                              const SizedBox(height: 12),
                              Container(
                                padding: const EdgeInsets.all(11),
                                decoration: BoxDecoration(color: AppColors.greenSoft, borderRadius: BorderRadius.circular(12)),
                                child: const Text(
                                  'تم تسليم الطلب. تُعرض خيارات الاستبدال والإرجاع ضمن القطع المؤهلة.',
                                  style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: AppColors.green, height: 1.7),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),

                      const SizedBox(height: 12),

                      // ------------------------------ Items ------------------------------
                      if (order.children.isNotEmpty) ...[
                        for (final child in order.children) ...[
                          OrderProtection(key: ValueKey(child.id), order: child, refresh: _load),
                          _ChildOrderCard(order: child, onReturn: _openReturnSheet),
                          const SizedBox(height: 12),
                        ],
                      ] else ...[
                        OrderProtection(key: ValueKey(order.id), order: order, refresh: _load),
                        _ItemsCard(
                          title: order.store?.name ?? 'قطع الطلب',
                          order: order,
                          items: order.items,
                          onReturn: _openReturnSheet,
                        ),
                        const SizedBox(height: 12),
                      ],

                      // ------------------------------ Return requests ------------------------------
                      if (order.returnRequests.isNotEmpty || order.children.any((child) => child.returnRequests.isNotEmpty)) ...[
                        AppCard(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Row(
                                children: [
                                  Icon(Icons.autorenew_rounded, size: 19, color: AppColors.accent),
                                  SizedBox(width: 8),
                                  Text('طلبات الاستبدال والإرجاع', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
                                ],
                              ),
                              const SizedBox(height: 6),
                              for (final r in [...order.returnRequests, ...order.children.expand((child) => child.returnRequests)]) _ReturnRequestTile(request: r),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],

                      // ------------------------------ Shipping ------------------------------
                      AppCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Row(
                              children: [
                                Icon(Icons.location_on_outlined, size: 20, color: AppColors.accent),
                                SizedBox(width: 8),
                                Text('عنوان التوصيل', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
                              ],
                            ),
                            const SizedBox(height: 8),
                            InfoRow(label: 'المستلم', value: order.shippingName),
                            InfoRow(label: 'الجوال', value: order.shippingPhone),
                            InfoRow(label: 'المدينة', value: '${order.shippingCity}${order.shippingDistrict != null ? ' — ${order.shippingDistrict}' : ''}'),
                            InfoRow(label: 'العنوان', value: order.shippingAddress),
                            if (order.notes != null) InfoRow(label: 'ملاحظات', value: order.notes!),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),

                      // ------------------------------ Payment summary ------------------------------
                      AppCard(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Row(
                              children: [
                                Icon(Icons.receipt_long_outlined, size: 20, color: AppColors.accent),
                                SizedBox(width: 8),
                                Text('ملخص الدفع', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
                              ],
                            ),
                            const SizedBox(height: 8),
                            InfoRow(label: 'مجموع القطع', value: formatSyp(order.itemsSubtotal)),
                            if (order.discountTotal > 0) InfoRow(label: 'الخصم${order.couponCode != null ? ' (${order.couponCode})' : ''}', value: '- ${formatSyp(order.discountTotal)}', valueColor: AppColors.green),
                            InfoRow(label: 'الشحن الموحّد', value: order.shippingTotal == 0 ? 'مجاني' : formatSyp(order.shippingTotal)),
                            const SizedBox(height: 4),
                            const Divider(),
                            const SizedBox(height: 4),
                            InfoRow(label: 'الإجمالي', value: formatSyp(order.total), bold: true),
                            InfoRow(label: 'طريقة الدفع', value: order.paymentMethodLabel),
                            if (order.walletPaid > 0) InfoRow(label: 'من المحفظة', value: formatSyp(order.walletPaid)),
                            InfoRow(label: 'حالة الدفع', value: order.paymentStatusLabel),
                          ],
                        ),
                      ),

                      if (order.canCancel) ...[
                        const SizedBox(height: 14),
                        OutlinedButton.icon(
                          onPressed: _cancelling ? null : _cancelOrder,
                          style: OutlinedButton.styleFrom(foregroundColor: AppColors.red, side: const BorderSide(color: AppColors.red)),
                          icon: _cancelling
                              ? const SizedBox(width: 17, height: 17, child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.red))
                              : const Icon(Icons.close_rounded, size: 19),
                          label: Text(_cancelling ? 'جارٍ الإلغاء...' : 'إلغاء الطلب'),
                        ),
                      ],
                    ],
                  ),
                ),
    );
  }
}

class _OrderHeader extends StatelessWidget {
  const _OrderHeader({required this.order});

  final Order order;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(order.orderNumber, textDirection: TextDirection.ltr, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, letterSpacing: 0.4)),
                    const SizedBox(height: 4),
                    Text('أُضيف في ${formatDateTime(order.createdAt)}', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                  ],
                ),
              ),
              StatusPill(status: order.status, label: order.statusLabel),
            ],
          ),
          if (order.isSplit) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
              decoration: BoxDecoration(color: AppColors.softFill, borderRadius: BorderRadius.circular(12)),
              child: Row(
                children: [
                  const Icon(Icons.call_split_rounded, size: 17, color: AppColors.muted),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'طلب مقسّم على ${order.children.length} وكالة — يُجمع في نقطة فرز واحدة ويصلك في طرد واحد.',
                      style: const TextStyle(fontSize: 12, color: AppColors.muted, height: 1.6, fontWeight: FontWeight.w600),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _ChildOrderCard extends StatelessWidget {
  const _ChildOrderCard({required this.order, required this.onReturn});

  final Order order;
  final void Function(OrderItem) onReturn;

  @override
  Widget build(BuildContext context) {
    return _ItemsCard(
      title: order.store?.name ?? 'الوكالة',
      order: order,
      items: order.items,
      onReturn: onReturn,
      showStatus: true,
    );
  }
}

class _ItemsCard extends StatelessWidget {
  const _ItemsCard({required this.title, required this.order, required this.items, required this.onReturn, this.showStatus = false});

  final String title;
  final Order order;
  final List<OrderItem> items;
  final void Function(OrderItem) onReturn;
  final bool showStatus;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.storefront_outlined, size: 19, color: AppColors.accent),
              const SizedBox(width: 7),
              Expanded(child: Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900))),
              if (showStatus) StatusPill(status: order.status, label: order.statusLabel, compact: true),
            ],
          ),
          const SizedBox(height: 4),
          for (var i = 0; i < items.length; i++) ...[
            if (i > 0) const Divider(height: 20),
            _ItemRow(
              item: items[i],
              canReturn: order.canRequestReturn && !items[i].hasReturnRequest && items[i].status == 'confirmed',
              onReturn: () => onReturn(items[i]),
            ),
          ],
        ],
      ),
    );
  }
}

class _ItemRow extends StatelessWidget {
  const _ItemRow({required this.item, required this.canReturn, required this.onReturn});

  final OrderItem item;
  final bool canReturn;
  final VoidCallback onReturn;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            GestureDetector(
              onTap: item.productSlug.isEmpty ? null : () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ProductScreen(slug: item.productSlug))),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: SizedBox(width: 62, height: 80, child: NetImage(url: item.image, iconSize: 24)),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (item.brandName != null && item.brandName!.isNotEmpty)
                    Text(item.brandName!, style: const TextStyle(fontSize: 11, color: AppColors.gold, fontWeight: FontWeight.w700)),
                  Text(item.productName, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, height: 1.5)),
                  const SizedBox(height: 3),
                  Text('المقاس: ${item.size} • اللون: ${item.color} • الكمية: ${item.quantity}', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      Text(formatSyp(item.lineTotal), style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800)),
                      const Spacer(),
                      if (item.status != 'pending' && item.status != 'confirmed')
                        StatusPill(status: item.status, label: item.statusLabel, compact: true),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
        if (item.status == 'rejected' && item.rejectionReason != null && item.rejectionReason!.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              decoration: BoxDecoration(color: AppColors.redSoft, borderRadius: BorderRadius.circular(10)),
              child: Text('سبب الرفض: ${item.rejectionReason}', style: const TextStyle(fontSize: 12, color: AppColors.red, fontWeight: FontWeight.w600, height: 1.6)),
            ),
          ),
        if (item.hasReturnRequest)
          const Padding(
            padding: EdgeInsets.only(top: 8),
            child: Row(
              children: [
                Icon(Icons.autorenew_rounded, size: 15, color: AppColors.muted),
                SizedBox(width: 5),
                Text('يوجد طلب استبدال/إرجاع لهذه القطعة', style: TextStyle(fontSize: 12, color: AppColors.muted, fontWeight: FontWeight.w600)),
              ],
            ),
          ),
        if (canReturn)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: OutlinedButton.icon(
              onPressed: onReturn,
              style: OutlinedButton.styleFrom(minimumSize: const Size(0, 40), padding: const EdgeInsets.symmetric(horizontal: 12)),
              icon: const Icon(Icons.autorenew_rounded, size: 17),
              label: const Text('طلب استبدال المقاس أو الإرجاع', style: TextStyle(fontSize: 12.5)),
            ),
          ),
      ],
    );
  }
}

class _ReturnRequestTile extends StatelessWidget {
  const _ReturnRequestTile({required this.request});

  final ReturnRequest request;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(top: 8),
      padding: const EdgeInsets.all(11),
      decoration: BoxDecoration(color: AppColors.softFill, borderRadius: BorderRadius.circular(13)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text(request.reference, textDirection: TextDirection.ltr, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800)),
              const SizedBox(width: 8),
              Text('• ${request.typeLabel}', style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: AppColors.muted)),
              const Spacer(),
              StatusPill(status: request.status, label: request.statusLabel, compact: true),
            ],
          ),
          const SizedBox(height: 5),
          Text(
            '${request.productName ?? 'قطعة'}${request.requestedSize != null ? ' — المقاس المطلوب: ${request.requestedSize}' : ''}',
            style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, height: 1.6),
          ),
          const SizedBox(height: 3),
          if (request.inspectionLabel != null) Text('الفحص — ${request.inspectionLabel}'),
                if (request.refundAmount > 0) Text('المبلغ المعاد إلى المحفظة — ${formatSyp(request.refundAmount)}'),
                Text('السبب: ${request.reasonLabel == null ? '' : '${request.reasonLabel} — '}${request.reason}', style: const TextStyle(fontSize: 12, color: AppColors.muted, height: 1.6)),
          if (request.agencyNote != null) Padding(padding: const EdgeInsets.only(top: 4), child: Text('ملاحظة الوكالة: ${request.agencyNote}', style: const TextStyle(fontSize: 12, color: AppColors.blue, height: 1.6, fontWeight: FontWeight.w600))),
          if (request.adminNote != null) Padding(padding: const EdgeInsets.only(top: 4), child: Text('ملاحظة الإدارة: ${request.adminNote}', style: const TextStyle(fontSize: 12, color: AppColors.blue, height: 1.6, fontWeight: FontWeight.w600))),
        ],
      ),
    );
  }
}

/// ورقة طلب الاستبدال أو الإرجاع لقطعة مُسلَّمة.
class _ReturnSheet extends StatefulWidget {
  const _ReturnSheet({required this.item});

  final OrderItem item;

  @override
  State<_ReturnSheet> createState() => _ReturnSheetState();
}

class _ReturnSheetState extends State<_ReturnSheet> {
  final _reasonCtrl = TextEditingController();
  String _type = 'exchange';
  String _reasonCode = 'size_fit';
  static const _reasons = {
    'size_fit': 'المقاس غير مناسب',
    'damaged': 'تالفة أو معيبة',
    'wrong_item': 'قطعة غير مطابقة',
    'changed_mind': 'تغيير الرأي',
    'other': 'سبب آخر',
  };
  List<String> _sizes = [];
  String? _size;
  bool _loadingSizes = true;
  bool _submitting = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadSizes());
  }

  @override
  void dispose() {
    _reasonCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadSizes() async {
    final slug = widget.item.productSlug;
    if (slug.isEmpty) {
      setState(() {
        _sizes = [];
        _loadingSizes = false;
      });
      return;
    }
    try {
      final res = await AppScope.of(context).api.get('/products/${Uri.encodeComponent(slug)}', auth: false);
      final product = Product.fromJson(asMap(asMap(res['data'])['product']));
      final sizes = <String>[];
      for (final v in product.variants) {
        if (v.isPurchasable && v.stockQuantity >= widget.item.quantity && v.color == widget.item.color && v.size != widget.item.size && !sizes.contains(v.size)) sizes.add(v.size);
      }
      if (!mounted) return;
      setState(() {
        _sizes = sizes;
        _size = sizes.isNotEmpty ? sizes.first : null;
        _loadingSizes = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _sizes = [];
        _size = null;
        _loadingSizes = false;
      });
    }
  }

  Future<void> _submit() async {
    final state = AppScope.of(context);
    setState(() => _error = null);
    if (_type == 'exchange' && (_size == null || _size!.isEmpty)) {
      setState(() => _error = 'يرجى اختيار المقاس المطلوب للاستبدال.');
      return;
    }
    if (_reasonCtrl.text.trim().length < 5) {
      setState(() => _error = 'يرجى كتابة سبب واضح للطلب (5 أحرف على الأقل).');
      return;
    }
    setState(() => _submitting = true);
    try {
      await state.api.post('/returns', body: {
        'order_item_id': widget.item.id,
        'type': _type,
        'reason_code': _reasonCode,
        'reason': _reasonCtrl.text.trim(),
        if (_type == 'exchange') 'requested_size': _size,
      });
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _submitting = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: SafeArea(
        top: false,
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(18, 14, 18, 18),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(child: Container(width: 42, height: 4, decoration: BoxDecoration(color: AppColors.line, borderRadius: BorderRadius.circular(10)))),
              const SizedBox(height: 14),
              const Text('طلب استبدال المقاس أو الإرجاع', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
              const SizedBox(height: 6),
              Text(
                '${widget.item.productName} — المقاس: ${widget.item.size} • اللون: ${widget.item.color}',
                style: const TextStyle(fontSize: 13, color: AppColors.muted, height: 1.6),
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: _TypeOption(
                      selected: _type == 'exchange',
                      icon: Icons.swap_horiz_rounded,
                      title: 'استبدال المقاس',
                      subtitle: 'استلام قطعة بالمقاس المطلوب',
                      onTap: () => setState(() => _type = 'exchange'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _TypeOption(
                      selected: _type == 'return',
                      icon: Icons.assignment_return_outlined,
                      title: 'إرجاع القطعة',
                      subtitle: 'استرداد قيمة القطعة',
                      onTap: () => setState(() => _type = 'return'),
                    ),
                  ),
                ],
              ),
              if (_type == 'exchange') ...[
                const SizedBox(height: 16),
                const Text('المقاس المطلوب', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                if (_loadingSizes)
                  const Padding(padding: EdgeInsets.symmetric(vertical: 8), child: LinearProgressIndicator(minHeight: 3, color: AppColors.gold, backgroundColor: AppColors.line))
                else
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: _sizes.map((s) {
                      final selected = s == _size;
                      return GestureDetector(
                        onTap: () => setState(() => _size = s),
                        child: Container(
                          constraints: const BoxConstraints(minWidth: 50),
                          height: 44,
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: selected ? AppColors.charcoal : AppColors.surface,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: selected ? AppColors.charcoal : AppColors.line),
                          ),
                          child: Text(s, style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: selected ? Colors.white : AppColors.charcoal)),
                        ),
                      );
                    }).toList(),
                  ),
              ],
              const SizedBox(height: 16),
              DropdownButtonFormField<String>(
                initialValue: _reasonCode,
                decoration: const InputDecoration(labelText: 'فئة السبب'),
                items: [for (final entry in _reasons.entries) DropdownMenuItem(value: entry.key, child: Text(entry.value))],
                onChanged: (value) => setState(() => _reasonCode = value ?? 'other'),
              ),
              const SizedBox(height: 12),
              const Text('سبب الطلب', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              TextField(
                controller: _reasonCtrl,
                maxLines: 3,
                maxLength: 255,
                decoration: InputDecoration(hintText: _type == 'exchange' ? 'مثال: المقاس ضيق قليلاً، أرغب بمقاس أكبر' : 'مثال: القطعة لا تناسبني وأرغب بإرجاعها'),
              ),
              if (_error != null) ...[
                const SizedBox(height: 4),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(11),
                  decoration: BoxDecoration(color: AppColors.redSoft, borderRadius: BorderRadius.circular(12)),
                  child: Text(_error!, style: const TextStyle(color: AppColors.red, fontSize: 12.5, fontWeight: FontWeight.w700, height: 1.6)),
                ),
              ],
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                decoration: BoxDecoration(color: const Color(0xFFF4EFE7), borderRadius: BorderRadius.circular(12)),
                child: const Text(
                  'بعد الإرسال توافق الوكالة على الطلب، ثم يُرتَّب استلام القطعة الأصلية عبر نقطة الفرز، ومن ثم إرسال المقاس الجديد أو استرداد القيمة. تصلك التحديثات في الإشعارات.',
                  style: TextStyle(fontSize: 12, color: AppColors.muted, height: 1.8),
                ),
              ),
              const SizedBox(height: 14),
              FilledButton(
                onPressed: _submitting ? null : _submit,
                child: _submitting
                    ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.2, color: Colors.white))
                    : Text(_type == 'exchange' ? 'إرسال طلب الاستبدال' : 'إرسال طلب الإرجاع'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _TypeOption extends StatelessWidget {
  const _TypeOption({required this.selected, required this.icon, required this.title, required this.subtitle, required this.onTap});

  final bool selected;
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: selected ? const Color(0xFFF7F1EC) : AppColors.surface,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: selected ? AppColors.charcoal : AppColors.line, width: selected ? 1.5 : 1),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(icon, size: 20, color: selected ? AppColors.accent : AppColors.muted),
                const Spacer(),
                Icon(selected ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded, size: 19, color: selected ? AppColors.accent : AppColors.line),
              ],
            ),
            const SizedBox(height: 8),
            Text(title, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800)),
            const SizedBox(height: 2),
            Text(subtitle, style: const TextStyle(fontSize: 11, color: AppColors.muted, height: 1.5)),
          ],
        ),
      ),
    );
  }
}
