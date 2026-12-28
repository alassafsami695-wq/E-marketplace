import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import '../widgets/store_app_bar.dart';
import 'home_screen.dart' show productGridDelegate;
import 'product_screen.dart';

/// المفضلة المتزامنة مع الحساب على جميع الأجهزة.
class FavoritesScreen extends StatefulWidget {
  const FavoritesScreen({super.key});

  @override
  State<FavoritesScreen> createState() => _FavoritesScreenState();
}

class _FavoritesScreenState extends State<FavoritesScreen> {
  List<Product> _items = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    final state = AppScope.of(context);
    if (!mounted) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await state.api.get('/favorites');
      if (!mounted) return;
      final data = asMap(res['data']);
      final ids = (data['ids'] as List?) ?? const [];
      state.favoriteIds
        ..clear()
        ..addAll(ids.map((e) => asInt(e)));
      setState(() {
        _items = asMapList(data['items']).map(Product.fromJson).toList();
        _loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    }
  }

  Future<void> _remove(Product product) async {
    final state = AppScope.of(context);
    try {
      final fav = await state.toggleFavorite(product.id);
      if (!mounted) return;
      if (!fav) {
        setState(() => _items.removeWhere((p) => p.id == product.id));
        showAppSnack(context, 'تمت الإزالة من المفضلة');
      }
    } on ApiException catch (e) {
      if (mounted) showAppSnack(context, e.message, error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    return Scaffold(
      appBar: const StoreAppBar(title: 'المفضلة'),
      body: _loading
          ? const LoadingView(label: 'جارٍ تحميل مفضلتك...')
          : _error != null
              ? ErrorRetry(message: _error!, onRetry: _load)
              : _items.isEmpty
                  ? const EmptyState(
                      icon: Icons.favorite_border_rounded,
                      title: 'مفضلتك فارغة',
                      text: 'اضغطي على القلب في أي قطعة تعجبك لتحفظيها هنا، وستتزامن تلقائياً على جميع أجهزتك بمجرد تسجيل الدخول.',
                    )
                  : RefreshIndicator(
                      color: AppColors.accent,
                      onRefresh: _load,
                      child: ListView(
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
                        children: [
                          Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: Text('${_items.length} قطعة محفوظة • متزامنة مع حسابك', style: const TextStyle(fontSize: 12.5, color: AppColors.muted, fontWeight: FontWeight.w600)),
                          ),
                          GridView.builder(
                            shrinkWrap: true,
                            physics: const NeverScrollableScrollPhysics(),
                            padding: EdgeInsets.zero,
                            itemCount: _items.length,
                            gridDelegate: productGridDelegate,
                            itemBuilder: (context, i) {
                              final p = _items[i];
                              return ProductCard(
                                product: p,
                                favorite: state.isFavorite(p.id),
                                onFavorite: () => _remove(p),
                                onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ProductScreen(slug: p.slug))),
                              );
                            },
                          ),
                        ],
                      ),
                    ),
    );
  }
}
