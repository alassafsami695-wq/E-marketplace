import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import '../widgets/store_app_bar.dart';
import 'order_detail_screen.dart';

/// قائمة طلباتي مع الحالة الحالية لكل طلب وإمكانية فتح التتبّع البصري.
class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key});

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  final List<Order> _orders = [];
  int _page = 1;
  int _lastPage = 1;
  int _total = 0;
  bool _loading = true;
  bool _loadingMore = false;
  String? _error;
  final ScrollController _scrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(() {
      if (_scrollController.position.pixels >= _scrollController.position.maxScrollExtent - 260 && !_loadingMore && _page < _lastPage) {
        _loadMore();
      }
    });
    WidgetsBinding.instance.addPostFrameCallback((_) => _load(reset: true));
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _load({bool reset = false}) async {
    final api = AppScope.of(context).api;
    if (reset) {
      setState(() {
        _loading = true;
        _error = null;
        _page = 1;
      });
    }
    try {
      final res = await api.get('/orders', query: {'page': reset ? 1 : _page, 'per_page': 10});
      if (!mounted) return;
      final items = asMapList(res['data']).map(Order.fromJson).toList();
      final meta = asMap(res['meta']);
      setState(() {
        if (reset) _orders.clear();
        _orders.addAll(items);
        _page = asInt(meta['current_page'], 1);
        _lastPage = asInt(meta['last_page'], 1);
        _total = asInt(meta['total'], items.length);
        _loading = false;
        _loadingMore = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
        _loadingMore = false;
      });
    }
  }

  Future<void> _loadMore() async {
    if (_loadingMore || _page >= _lastPage) return;
    setState(() => _loadingMore = true);
    _page += 1;
    await _load();
  }

  Future<void> _open(Order order) async {
    await Navigator.of(context).push(MaterialPageRoute(builder: (_) => OrderDetailScreen(orderNumber: order.orderNumber)));
    if (mounted) _load(reset: true);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: const StoreAppBar(title: 'طلباتي'),
      body: _loading
          ? const LoadingView(label: 'جارٍ تحميل طلباتك...')
          : _error != null && _orders.isEmpty
              ? ErrorRetry(message: _error!, onRetry: () => _load(reset: true))
              : _orders.isEmpty
                  ? const EmptyState(
                      icon: Icons.receipt_long_outlined,
                      title: 'لا توجد طلبات بعد',
                      text: 'عند إتمام أول طلب لك سيظهر هنا مع شريط تتبّع بصري لكل مرحلة: قيد التأكيد من الوكالة، التجهيز، نقطة الفرز، الشحن، والتسليم.',
                    )
                  : RefreshIndicator(
                      color: AppColors.accent,
                      onRefresh: () => _load(reset: true),
                      child: ListView(
                        controller: _scrollController,
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
                        children: [
                          Padding(
                            padding: const EdgeInsets.only(bottom: 10),
                            child: Text('$_total طلب', style: const TextStyle(fontSize: 12.5, color: AppColors.muted, fontWeight: FontWeight.w600)),
                          ),
                          for (final order in _orders) ...[
                            _OrderCard(order: order, onTap: () => _open(order)),
                            const SizedBox(height: 10),
                          ],
                          if (_loadingMore)
                            const Padding(
                              padding: EdgeInsets.symmetric(vertical: 14),
                              child: Center(child: SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2.2, color: AppColors.accent))),
                            )
                          else if (_page < _lastPage)
                            OutlinedButton(onPressed: _loadMore, child: const Text('عرض المزيد'))
                          else
                            Padding(
                              padding: const EdgeInsets.only(top: 8),
                              child: Center(child: Text('وصلتِ إلى نهاية الطلبات', style: const TextStyle(fontSize: 12, color: AppColors.muted))),
                            ),
                        ],
                      ),
                    ),
    );
  }
}

class _OrderCard extends StatelessWidget {
  const _OrderCard({required this.order, required this.onTap});

  final Order order;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final items = order.allItems;
    final thumbs = items.where((i) => (i.image ?? '').isNotEmpty).take(4).toList();
    final itemsCount = items.fold<int>(0, (s, i) => s + i.quantity);
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: cardDecoration(),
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
                      Text(order.orderNumber, textDirection: TextDirection.ltr, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, letterSpacing: 0.3)),
                      const SizedBox(height: 3),
                      Text(formatDateTime(order.createdAt), style: const TextStyle(fontSize: 11.5, color: AppColors.muted)),
                    ],
                  ),
                ),
                StatusPill(status: order.status, label: order.statusLabel, compact: true),
              ],
            ),
            if (thumbs.isNotEmpty) ...[
              const SizedBox(height: 12),
              Row(
                children: [
                  for (final item in thumbs)
                    Padding(
                      padding: const EdgeInsets.only(left: 8),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(11),
                        child: SizedBox(width: 52, height: 66, child: NetImage(url: item.image, iconSize: 20)),
                      ),
                    ),
                  if (items.length > thumbs.length)
                    Container(
                      width: 52,
                      height: 66,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(color: AppColors.softFill, borderRadius: BorderRadius.circular(11)),
                      child: Text('+${items.length - thumbs.length}', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: AppColors.muted)),
                    ),
                ],
              ),
            ],
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '$itemsCount قطعة${order.isSplit ? ' • ${order.children.length} وكالات — طرد واحد' : (order.store != null ? ' • ${order.store!.name}' : '')}',
                        style: const TextStyle(fontSize: 12, color: AppColors.muted, height: 1.5),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 2),
                      Text(formatSyp(order.total), style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900)),
                    ],
                  ),
                ),
                const Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text('تتبّع الطلب', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: AppColors.accent)),
                    SizedBox(width: 2),
                    Icon(Icons.arrow_back_rounded, size: 16, color: AppColors.accent),
                  ],
                ),
              ],
            ),
            if (order.status == 'delivered') ...[
              const SizedBox(height: 10),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                decoration: BoxDecoration(color: AppColors.greenSoft, borderRadius: BorderRadius.circular(11)),
                child: const Text(
                  'تم التسليم — يمكنك طلب استبدال المقاس أو الإرجاع من صفحة الطلب.',
                  style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: AppColors.green, height: 1.5),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
