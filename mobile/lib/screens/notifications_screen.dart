import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import '../widgets/store_app_bar.dart';
import 'order_detail_screen.dart';

/// مركز الإشعارات: تُحفظ جميع الإشعارات في قاعدة البيانات وتُعرض هنا،
/// مع دعم الإشعارات الفورية (FCM) عند تفعيلها.
class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<AppNotification> _items = [];
  int _unread = 0;
  bool _loading = true;
  bool _markingAll = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    final state = AppScope.of(context);
    try {
      final res = await state.api.get('/notifications');
      if (!mounted) return;
      final data = asMap(res['data']);
      setState(() {
        _items = asMapList(data['items']).map(AppNotification.fromJson).toList();
        _unread = asInt(data['unread_count']);
        _loading = false;
        _error = null;
      });
      state.unreadCount = _unread;
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  Future<void> _markAll() async {
    if (_markingAll || _unread == 0) return;
    final state = AppScope.of(context);
    setState(() => _markingAll = true);
    try {
      await state.api.post('/notifications/read-all');
      if (!mounted) return;
      final now = DateTime.now();
      setState(() {
        _items = _items.map((n) => AppNotification(id: n.id, title: n.title, body: n.body, url: n.url, readAt: n.readAt ?? now, createdAt: n.createdAt)).toList();
        _unread = 0;
        _markingAll = false;
      });
      state.unreadCount = 0;
      showAppSnack(context, 'تم تعليم جميع الإشعارات كمقروءة');
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _markingAll = false);
      showAppSnack(context, e.message, error: true);
    }
  }

  Future<void> _open(AppNotification n) async {
    final state = AppScope.of(context);
    if (n.isUnread) {
      try {
        await state.api.post('/notifications/${Uri.encodeComponent(n.id)}/read');
        if (!mounted) return;
        final now = DateTime.now();
        setState(() {
          _items = _items.map((x) => x.id == n.id ? AppNotification(id: x.id, title: x.title, body: x.body, url: x.url, readAt: now, createdAt: x.createdAt) : x).toList();
          if (_unread > 0) _unread -= 1;
        });
        state.unreadCount = _unread;
      } on ApiException catch (_) {
        // تعليم القراءة غير حاسم.
      }
    }
    if (!mounted) return;
    final orderMatch = RegExp(r'/orders/([A-Za-z0-9\-]+)').firstMatch(n.url ?? '');
    if (orderMatch != null) {
      final orderNumber = orderMatch.group(1)!;
      if (orderNumber.toUpperCase() != 'CANCEL') {
        Navigator.of(context).push(MaterialPageRoute(builder: (_) => OrderDetailScreen(orderNumber: orderNumber)));
        return;
      }
    }
    if (!n.isUnread || n.url != null) return;
    showAppSnack(context, n.body);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: StoreAppBar(
        title: 'الإشعارات',
        actions: [
          if (_unread > 0)
            TextButton(
              onPressed: _markingAll ? null : _markAll,
              child: const Text('قراءة الكل', style: TextStyle(fontSize: 13)),
            ),
        ],
      ),
      body: _loading
          ? const LoadingView(label: 'جارٍ تحميل الإشعارات...')
          : _error != null
              ? ErrorRetry(message: _error!, onRetry: _load)
              : RefreshIndicator(
                  color: AppColors.accent,
                  onRefresh: _load,
                  child: _items.isEmpty
                      ? ListView(
                          children: const [
                            SizedBox(height: 70),
                            EmptyState(
                              icon: Icons.notifications_none_rounded,
                              title: 'لا توجد إشعارات بعد',
                              text: 'ستصلك هنا تحديثات طلباتك: تأكيد الوكالة، الشحن، التسليم، وطلبات الاستبدال والإرجاع.',
                            ),
                          ],
                        )
                      : ListView(
                          padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
                          children: [
                            Padding(
                              padding: const EdgeInsets.only(bottom: 10),
                              child: Text(
                                _unread > 0 ? 'لديك $_unread إشعار غير مقروء' : 'جميع الإشعارات مقروءة',
                                style: const TextStyle(fontSize: 12.5, color: AppColors.muted, fontWeight: FontWeight.w600),
                              ),
                            ),
                            for (final n in _items) ...[
                              _NotificationTile(notification: n, onTap: () => _open(n)),
                              const SizedBox(height: 8),
                            ],
                          ],
                        ),
                ),
    );
  }
}

class _NotificationTile extends StatelessWidget {
  const _NotificationTile({required this.notification, required this.onTap});

  final AppNotification notification;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final unread = notification.isUnread;
    final url = notification.url ?? '';
    final isReturn = url.contains('/returns');
    final isOrder = url.contains('/orders/');
    final icon = isReturn ? Icons.autorenew_rounded : (isOrder ? Icons.local_shipping_outlined : Icons.notifications_none_rounded);
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: Container(
        padding: const EdgeInsets.all(13),
        decoration: BoxDecoration(
          color: unread ? const Color(0xFFFBF6F2) : AppColors.surface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: unread ? const Color(0xFFE7D3C9) : AppColors.line),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(color: unread ? const Color(0xFFF3E6DF) : AppColors.softFill, shape: BoxShape.circle),
              child: Icon(icon, size: 20, color: unread ? AppColors.accent : AppColors.muted),
            ),
            const SizedBox(width: 11),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Text(
                          notification.title,
                          style: TextStyle(fontSize: 13.5, fontWeight: unread ? FontWeight.w800 : FontWeight.w600, height: 1.5),
                        ),
                      ),
                      if (unread)
                        Container(
                          margin: const EdgeInsets.only(top: 5, right: 6),
                          width: 8,
                          height: 8,
                          decoration: const BoxDecoration(color: AppColors.accent, shape: BoxShape.circle),
                        ),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Text(notification.body, style: const TextStyle(fontSize: 12.5, color: Color(0xFF4A4641), height: 1.7)),
                  const SizedBox(height: 5),
                  Row(
                    children: [
                      Text(formatDateTime(notification.createdAt), style: const TextStyle(fontSize: 11, color: AppColors.muted)),
                      const Spacer(),
                      if (isOrder)
                        const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text('عرض الطلب', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: AppColors.accent)),
                            SizedBox(width: 2),
                            Icon(Icons.arrow_back_rounded, size: 14, color: AppColors.accent),
                          ],
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
