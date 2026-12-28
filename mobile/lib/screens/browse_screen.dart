import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import '../widgets/store_app_bar.dart';
import 'home_screen.dart' show categoryIcon;
import 'shop_screen.dart';

/// تبويب «التصنيفات-الماركات»: استعراض التصنيفات والماركات والوصول لمنتجات كل منها.
class BrowseScreen extends StatefulWidget {
  const BrowseScreen({super.key, required this.onOpenTab});

  final ValueChanged<int> onOpenTab;

  @override
  State<BrowseScreen> createState() => _BrowseScreenState();
}

class _BrowseScreenState extends State<BrowseScreen> {
  List<Category> _categories = [];
  List<Brand> _brands = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    if (mounted) setState(() => _error = null);
    final api = AppScope.of(context).api;
    try {
      final results = await Future.wait([api.get('/categories', auth: false), api.get('/brands', auth: false)]);
      if (!mounted) return;
      setState(() {
        _categories = asMapList(results[0]['data']).map(Category.fromJson).toList();
        _brands = asMapList(results[1]['data']).map(Brand.fromJson).toList();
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

  @override
  Widget build(BuildContext context) {
    final featured = _brands.where((b) => b.isFeatured).toList();
    final others = _brands.where((b) => !b.isFeatured).toList();

    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: StoreAppBar(
          title: 'التصنيفات والماركات',
          bottom: const TabBar(
            labelColor: AppColors.charcoal,
            unselectedLabelColor: AppColors.muted,
            indicatorColor: AppColors.accent,
            indicatorWeight: 2.5,
            dividerColor: AppColors.line,
            labelStyle: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800),
            unselectedLabelStyle: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600),
            tabs: [
              Tab(text: 'التصنيفات'),
              Tab(text: 'الماركات'),
            ],
          ),
        ),
        body: _loading
            ? const LoadingView()
            : _error != null
                ? ErrorRetry(message: _error!, onRetry: _load)
                : TabBarView(
                    children: [
                      // ------------------------------ التصنيفات ------------------------------
                      RefreshIndicator(
                        color: AppColors.accent,
                        onRefresh: _load,
                        child: _categories.isEmpty
                            ? ListView(children: const [
                                SizedBox(height: 80),
                                EmptyState(icon: Icons.grid_view_rounded, title: 'لا توجد تصنيفات بعد', text: 'ستظهر التصنيفات هنا بمجرد إضافتها من لوحة الإدارة.'),
                              ])
                            : ListView.separated(
                                padding: const EdgeInsets.all(16),
                                itemCount: _categories.length + 1,
                                separatorBuilder: (_, _) => const SizedBox(height: 10),
                                itemBuilder: (context, i) {
                                  if (i == _categories.length) {
                                    return Padding(
                                      padding: const EdgeInsets.only(top: 8),
                                      child: OutlinedButton.icon(
                                        onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const ShopScreen(title: 'كل القطع'))),
                                        icon: const Icon(Icons.shopping_bag_outlined, size: 19),
                                        label: const Text('استعراض كل القطع'),
                                      ),
                                    );
                                  }
                                  final c = _categories[i];
                                  return _CategoryRow(
                                    category: c,
                                    onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ShopScreen(categorySlug: c.slug, title: c.name))),
                                  );
                                },
                              ),
                      ),
                      // ------------------------------ الماركات ------------------------------
                      RefreshIndicator(
                        color: AppColors.accent,
                        onRefresh: _load,
                        child: _brands.isEmpty
                            ? ListView(children: const [
                                SizedBox(height: 80),
                                EmptyState(icon: Icons.diamond_outlined, title: 'لا توجد ماركات بعد', text: 'ستظهر الماركات هنا بمجرد إضافتها من لوحة الإدارة.'),
                              ])
                            : ListView(
                                padding: const EdgeInsets.all(16),
                                children: [
                                  if (featured.isNotEmpty) ...[
                                    const SectionTitle(title: 'ماركات مميزة', eyebrow: 'مختارة لك'),
                                    const SizedBox(height: 10),
                                    for (final b in featured) Padding(padding: const EdgeInsets.only(bottom: 10), child: _BrandRow(brand: b)),
                                    const SizedBox(height: 14),
                                  ],
                                  if (others.isNotEmpty) ...[
                                    const SectionTitle(title: 'كل الماركات', eyebrow: 'تصفّحي'),
                                    const SizedBox(height: 10),
                                    for (final b in others) Padding(padding: const EdgeInsets.only(bottom: 10), child: _BrandRow(brand: b)),
                                  ],
                                ],
                              ),
                      ),
                    ],
                  ),
      ),
    );
  }
}

class _CategoryRow extends StatelessWidget {
  const _CategoryRow({required this.category, required this.onTap});

  final Category category;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: cardDecoration(),
        child: Row(
          children: [
            Container(
              width: 62,
              height: 62,
              decoration: BoxDecoration(color: AppColors.softFill, borderRadius: BorderRadius.circular(14)),
              clipBehavior: Clip.antiAlias,
              child: category.image != null && category.image!.isNotEmpty
                  ? NetImage(url: category.image, iconSize: 26)
                  : Icon(categoryIcon(category.name), size: 28, color: AppColors.accent),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(category.name, style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 3),
                  Text('${category.productsCount} قطعة متاحة', style: const TextStyle(fontSize: 12.5, color: AppColors.muted)),
                ],
              ),
            ),
            const Icon(Icons.arrow_back_rounded, size: 20, color: AppColors.gold),
          ],
        ),
      ),
    );
  }
}

class _BrandRow extends StatelessWidget {
  const _BrandRow({required this.brand});

  final Brand brand;

  @override
  Widget build(BuildContext context) {
    final trimmed = brand.name.trim();
    final initial = trimmed.isNotEmpty ? trimmed.substring(0, 1) : '•';
    return GestureDetector(
      onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ShopScreen(brandSlug: brand.slug, title: brand.name))),
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: cardDecoration(),
        child: Row(
          children: [
            Container(
              width: 54,
              height: 54,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: brand.isFeatured ? AppColors.charcoal : AppColors.softFill,
                borderRadius: BorderRadius.circular(14),
                border: brand.isFeatured ? Border.all(color: AppColors.gold.withValues(alpha: 0.6)) : null,
              ),
              clipBehavior: Clip.antiAlias,
              child: brand.logo != null && brand.logo!.isNotEmpty
                  ? NetImage(url: brand.logo, iconSize: 22)
                  : Text(initial, style: TextStyle(fontSize: 21, fontWeight: FontWeight.w900, color: brand.isFeatured ? Colors.white : AppColors.accent)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Flexible(child: Text(brand.name, style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800))),
                      if (brand.isFeatured) ...[
                        const SizedBox(width: 6),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                          decoration: BoxDecoration(color: AppColors.amberSoft, borderRadius: BorderRadius.circular(20)),
                          child: const Text('مميزة', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: AppColors.amber)),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 3),
                  Text(
                    brand.description?.isNotEmpty == true ? brand.description! : '${brand.productsCount} قطعة من ماركة ${brand.name}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12.5, color: AppColors.muted, height: 1.55),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text('${brand.productsCount}', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w900, color: AppColors.accent)),
                const Text('قطعة', style: TextStyle(fontSize: 10.5, color: AppColors.muted)),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
