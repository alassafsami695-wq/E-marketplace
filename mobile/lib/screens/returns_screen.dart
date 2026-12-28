import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import '../widgets/store_app_bar.dart';
import 'order_detail_screen.dart';

/// طلبات الاستبدال والإرجاع الخاصة بالعميل مع حالتها وملاحظات الوكالة والإدارة.
class ReturnsScreen extends StatefulWidget {
  const ReturnsScreen({super.key});

  @override
  State<ReturnsScreen> createState() => _ReturnsScreenState();
}

class _ReturnsScreenState extends State<ReturnsScreen> {
  List<ReturnRequest> _items = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    final state = AppScope.of(context);
    try {
      final res = await state.api.get('/returns');
      if (!mounted) return;
      setState(() {
        _items = asMapList(res['data']).map(ReturnRequest.fromJson).toList();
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

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: const StoreAppBar(title: 'الاستبدال والإرجاع'),
      body: _loading
          ? const LoadingView(label: 'جارٍ تحميل الطلبات...')
          : _error != null
              ? ErrorRetry(message: _error!, onRetry: _load)
              : RefreshIndicator(
                  color: AppColors.accent,
                  onRefresh: _load,
                  child: _items.isEmpty
                      ? ListView(
                          padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
                          children: [
                            Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: const Color(0xFFF4EFE7),
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(color: const Color(0xFFE7DCCB)),
                              ),
                              child: const Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Icon(Icons.autorenew_rounded, size: 19, color: AppColors.accent),
                                      SizedBox(width: 8),
                                      Text('كيف أطلب استبدال المقاس أو الإرجاع؟', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800)),
                                    ],
                                  ),
                                  SizedBox(height: 8),
                                  Text(
                                    '1) افتحي صفحة الطلب المُسلَّم من «طلباتي».\n2) اختاري «طلب استبدال المقاس أو الإرجاع» بجانب القطعة.\n3) حدّدي النوع (استبدال مقاس / إرجاع) والمقاس المطلوب واكتبي السبب.\n4) توافق الوكالة على الطلب ثم يُرتَّب الاستلام عبر نقطة الفرز، وبعدها يُرسل المقاس الجديد أو تُسترد القيمة.',
                                    style: TextStyle(fontSize: 12.5, color: Color(0xFF4A4641), height: 1.9),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 14),
                            const EmptyState(
                              icon: Icons.assignment_return_outlined,
                              title: 'لا توجد طلبات استبدال أو إرجاع',
                              text: 'عند تقديم أي طلب استبدال أو إرجاع لقطعة مُسلَّمة سيظهر هنا مع حالته وتحديثاته أولاً بأول.',
                            ),
                          ],
                        )
                      : ListView(
                          padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
                          children: [
                            Padding(
                              padding: const EdgeInsets.only(bottom: 10),
                              child: Text('${_items.length} طلب', style: const TextStyle(fontSize: 12.5, color: AppColors.muted, fontWeight: FontWeight.w600)),
                            ),
                            for (final r in _items) ...[
                              _ReturnCard(request: r),
                              const SizedBox(height: 10),
                            ],
                          ],
                        ),
                ),
    );
  }
}

class _ReturnCard extends StatelessWidget {
  const _ReturnCard({required this.request});

  final ReturnRequest request;

  @override
  Widget build(BuildContext context) {
    final isExchange = request.type == 'exchange';
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(color: isExchange ? const Color(0xFFF3E6DF) : AppColors.softFill, borderRadius: BorderRadius.circular(12)),
                child: Icon(isExchange ? Icons.swap_horiz_rounded : Icons.assignment_return_outlined, size: 21, color: isExchange ? AppColors.accent : AppColors.muted),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(request.reference, textDirection: TextDirection.ltr, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w900, letterSpacing: 0.3)),
                    const SizedBox(height: 2),
                    Text('${request.typeLabel}${request.storeName != null ? ' • ${request.storeName}' : ''}', style: const TextStyle(fontSize: 12, color: AppColors.muted, fontWeight: FontWeight.w600)),
                  ],
                ),
              ),
              StatusPill(status: request.status, label: request.statusLabel, compact: true),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if ((request.itemImage ?? '').isNotEmpty)
                ClipRRect(
                  borderRadius: BorderRadius.circular(11),
                  child: SizedBox(width: 56, height: 72, child: NetImage(url: request.itemImage, iconSize: 22)),
                ),
              if ((request.itemImage ?? '').isNotEmpty) const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(request.productName ?? 'قطعة', style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, height: 1.5)),
                    const SizedBox(height: 2),
                    if (request.itemSize != null || request.itemColor != null)
                      Text(
                        [if (request.itemSize != null) 'المقاس: ${request.itemSize}', if (request.itemColor != null) 'اللون: ${request.itemColor}'].join(' • '),
                        style: const TextStyle(fontSize: 12, color: AppColors.muted),
                      ),
                    if (isExchange && request.requestedSize != null) ...[
                      const SizedBox(height: 4),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                        decoration: BoxDecoration(color: AppColors.greenSoft, borderRadius: BorderRadius.circular(20)),
                        child: Text('المقاس المطلوب: ${request.requestedSize}', style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: AppColors.green)),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 9),
            decoration: BoxDecoration(color: AppColors.softFill, borderRadius: BorderRadius.circular(12)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (request.inspectionLabel != null) Text('الفحص — ${request.inspectionLabel}'),
                if (request.refundAmount > 0) Text('المبلغ المعاد إلى المحفظة — ${formatSyp(request.refundAmount)}'),
                Text('السبب: ${request.reasonLabel == null ? '' : '${request.reasonLabel} — '}${request.reason}', style: const TextStyle(fontSize: 12.5, color: Color(0xFF4A4641), height: 1.7)),
                if (request.agencyNote != null && request.agencyNote!.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 5),
                    child: Text('ملاحظة الوكالة: ${request.agencyNote}', style: const TextStyle(fontSize: 12.5, color: AppColors.blue, fontWeight: FontWeight.w600, height: 1.7)),
                  ),
                if (request.adminNote != null && request.adminNote!.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 5),
                    child: Text('ملاحظة الإدارة: ${request.adminNote}', style: const TextStyle(fontSize: 12.5, color: AppColors.blue, fontWeight: FontWeight.w600, height: 1.7)),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Text('تاريخ الطلب: ${formatDate(request.createdAt)}', style: const TextStyle(fontSize: 11.5, color: AppColors.muted)),
              const Spacer(),
              if (request.orderNumber != null)
                TextButton.icon(
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => OrderDetailScreen(orderNumber: request.orderNumber!)),
                  ),
                  style: TextButton.styleFrom(padding: const EdgeInsets.symmetric(horizontal: 6), visualDensity: VisualDensity.compact),
                  icon: const Icon(Icons.receipt_long_outlined, size: 16),
                  label: Text('عرض الطلب ${request.orderNumber}', style: const TextStyle(fontSize: 12.5)),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
