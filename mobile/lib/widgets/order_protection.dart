import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/format.dart';
import '../core/models.dart';
import 'common.dart';

class OrderProtection extends StatefulWidget {
  const OrderProtection({
    super.key,
    required this.order,
    required this.refresh,
  });

  final Order order;
  final Future<void> Function() refresh;

  @override
  State<OrderProtection> createState() => _OrderProtectionState();
}

class _OrderProtectionState extends State<OrderProtection> {
  final _reason = TextEditingController();
  final _form = GlobalKey<FormState>();
  bool _opening = false;
  bool _busy = false;

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  Future<void> _send(String action, {Map<String, dynamic>? body}) async {
    setState(() => _busy = true);
    try {
      await AppScope.of(
        context,
      ).api.post('/orders/${widget.order.id}/$action', body: body);
      if (!mounted) return;
      setState(() => _opening = false);
      await widget.refresh();
    } on ApiException catch (error) {
      if (mounted) showAppSnack(context, error.message, error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _accept() async {
    final accepted = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('تأكيد الاستلام'),
        content: const Text('سيؤدي التأكيد إلى إنهاء فترة فحص الطلب.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('تراجع'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('تأكيد'),
          ),
        ],
      ),
    );
    if (accepted == true && mounted) await _send('accept-delivery');
  }

  @override
  Widget build(BuildContext context) {
    final order = widget.order;
    final deadline = order.inspectionEndsAt;
    if (deadline == null) return const SizedBox.shrink();
    final dispute = order.dispute;
    final open =
        deadline.isAfter(DateTime.now()) &&
        !order.buyerAccepted &&
        dispute.isEmpty;
    const statuses = {
      'open': 'نزاع مفتوح',
      'refunded': 'تم رد المبلغ للمحفظة',
      'released': 'تم اعتماد مستحقات الوكالة',
    };
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: AppCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              order.store == null
                  ? 'حماية الطلب'
                  : 'حماية الطلب · ${order.store!.name}',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            if (dispute.isNotEmpty) ...[
              Text(statuses[dispute['status']] ?? ''),
              Text(asString(dispute['reason'])),
              if (dispute['seller_response'] != null)
                Text('رد الوكالة — ${dispute['seller_response']}'),
              if (dispute['resolution_note'] != null)
                Text('قرار الإدارة — ${dispute['resolution_note']}'),
            ] else
              Text(
                order.buyerAccepted
                    ? 'تم تأكيد الاستلام.'
                    : open
                    ? 'تنتهي فترة الفحص في ${formatDate(deadline)}'
                    : 'انتهت فترة الفحص.',
              ),
            if (open)
              Wrap(
                spacing: 8,
                children: [
                  OutlinedButton(
                    onPressed: _busy ? null : _accept,
                    child: const Text('تأكيد الاستلام'),
                  ),
                  OutlinedButton(
                    onPressed: _busy
                        ? null
                        : () => setState(() => _opening = !_opening),
                    child: const Text('فتح نزاع'),
                  ),
                ],
              ),
            if (open && _opening)
              Form(
                key: _form,
                child: Column(
                  children: [
                    TextFormField(
                      controller: _reason,
                      maxLength: 1000,
                      maxLines: 3,
                      decoration: const InputDecoration(
                        labelText: 'سبب النزاع',
                      ),
                      validator: (value) =>
                          value == null || value.trim().isEmpty
                          ? 'أدخل سبب النزاع.'
                          : null,
                    ),
                    FilledButton(
                      onPressed: _busy
                          ? null
                          : () {
                              if (_form.currentState!.validate()) {
                                _send(
                                  'disputes',
                                  body: {'reason': _reason.text.trim()},
                                );
                              }
                            },
                      child: const Text('إرسال النزاع'),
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
