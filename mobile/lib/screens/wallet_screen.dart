import 'package:flutter/material.dart';

import '../core/format.dart';
import '../core/models.dart';
import '../widgets/common.dart';
import '../widgets/store_app_bar.dart';

class WalletScreen extends StatefulWidget {
  const WalletScreen({super.key});

  @override
  State<WalletScreen> createState() => _WalletScreenState();
}

class _WalletScreenState extends State<WalletScreen> {
  static const _labels = {
    'checkout': 'دفع طلب',
    'checkout_refund': 'استرداد دفعة المحفظة',
    'mock_card_refund': 'استرداد البطاقة إلى المحفظة',
    'return_refund': 'استرداد مرتجع',
    'dispute_refund': 'تسوية نزاع',
    'compensation': 'تعويض',
    'cashback': 'استرداد نقدي',
  };

  late Future<Map<String, dynamic>> _request;
  int _page = 1;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _request = _load();
  }

  Future<Map<String, dynamic>> _load() async {
    final response = await AppScope.of(
      context,
    ).api.get('/wallet', query: {'page': _page});
    return asMap(response['data']);
  }

  void _go(int page) {
    setState(() {
      _page = page;
      _request = _load();
    });
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: const StoreAppBar(title: 'المحفظة'),
    body: FutureBuilder<Map<String, dynamic>>(
      future: _request,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return const Center(child: CircularProgressIndicator());
        }
        if (snapshot.hasError) {
          return Center(
            child: TextButton(
              onPressed: () => _go(_page),
              child: Text('${snapshot.error}\nإعادة المحاولة'),
            ),
          );
        }
        final wallet = snapshot.data ?? {};
        final entries = asMapList(wallet['entries']);
        final lastPage = asInt(wallet['last_page']);
        return ListView(
          padding: const EdgeInsets.all(16),
          children: [
            AppCard(
              child: InfoRow(
                label: 'الرصيد المتاح',
                value: formatSyp(asDouble(wallet['balance'])),
                bold: true,
              ),
            ),
            const SizedBox(height: 16),
            Text('الحركات', style: Theme.of(context).textTheme.titleMedium),
            if (entries.isEmpty)
              const ListTile(title: Text('لا توجد حركات بعد.')),
            for (final entry in entries)
              ListTile(
                title: Text(_labels[entry['type']] ?? asString(entry['type'])),
                subtitle: Text(formatDate(parseDate(entry['created_at']))),
                trailing: Text(formatSyp(asInt(entry['amount_minor']) / 100)),
              ),
            if (lastPage > 1)
              Wrap(
                spacing: 8,
                children: [
                  OutlinedButton(
                    onPressed: _page > 1 ? () => _go(_page - 1) : null,
                    child: const Text('السابق'),
                  ),
                  OutlinedButton(
                    onPressed: _page < lastPage ? () => _go(_page + 1) : null,
                    child: const Text('التالي'),
                  ),
                ],
              ),
          ],
        );
      },
    ),
  );
}
