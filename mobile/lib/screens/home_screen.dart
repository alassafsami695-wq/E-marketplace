import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import '../widgets/store_app_bar.dart';
import 'product_screen.dart';
import 'shop_screen.dart';

const SliverGridDelegateWithFixedCrossAxisCount productGridDelegate = SliverGridDelegateWithFixedCrossAxisCount(
  crossAxisCount: 2,
  crossAxisSpacing: 12,
  mainAxisSpacing: 18,
  childAspectRatio: 0.50,
);

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, required this.onOpenTab});

  final ValueChanged<int> onOpenTab;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  HomeData? _data;
  bool _loading = true;
  String? _error;
  String _filter = 'all';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    if (mounted) setState(() => _error = null);
    try {
      final res = await AppScope.of(context).api.get('/home', auth: false);
      if (!mounted) return;
      setState(() {
        _data = HomeData.fromJson(asMap(res['data']));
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

  void _openProduct(Product p) {
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => ProductScreen(slug: p.slug)));
  }

  void _openShop({String? brand, String? category, String? title, String? q}) {
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => ShopScreen(brandSlug: brand, categorySlug: category, title: title ?? 'المتجر', initialQuery: q)));
  }

  List<Product> get _filteredProducts {
    final all = <Product>[...?_data?.featured, ...?_data?.newest];
    final seen = <int>{};
    final unique = <Product>[];
    for (final p in all) {
      if (seen.add(p.id)) unique.add(p);
    }
    List<Product> out;
    switch (_filter) {
      case 'offer':
        out = unique.where((p) => p.compareAtPrice != null && p.compareAtPrice! > p.price).toList();
        break;
      case 'new':
        out = [...?_data?.newest];
        break;
      case 'featured':
        out = [...?_data?.featured];
        break;
      default:
        out = unique;
    }
    return out.take(6).toList();
  }

  @override
  Widget build(BuildContext context) {
    final data = _data;
    return Scaffold(
      appBar: const StoreAppBar(showBrand: true),
      body: _loading
          ? const LoadingView()
          : _error != null && data == null
              ? ErrorRetry(message: _error!, onRetry: _load)
              : RefreshIndicator(
                  color: AppColors.accent,
                  onRefresh: _load,
                  child: ListView(
                    padding: const EdgeInsets.only(bottom: 28),
                    children: [
                      const _PromoStrip(),
                      const SizedBox(height: 14),
                      Padding(
                        padding: screenPadding,
                        child: _SearchBox(onTap: () => _openShop(title: 'البحث في المتجر')),
                      ),
                      const SizedBox(height: 14),
                      Padding(padding: screenPadding, child: _HeroBanner(onTap: () => _openShop(title: 'كل القطع'))),
                      const SizedBox(height: 14),
                      Padding(
                        padding: screenPadding,
                        child: _SecondaryHero(
                          product: (data?.featured.isNotEmpty ?? false)
                              ? data!.featured.length > 1 ? data.featured[1] : data.featured.first
                              : (data?.newest.isNotEmpty ?? false) ? data!.newest.first : null,
                          onTap: (p) => p != null ? _openProduct(p) : _openShop(title: 'وصل حديثاً'),
                        ),
                      ),
                      const SizedBox(height: 26),
                      if ((data?.brands ?? const []).isNotEmpty) ...[
                        Padding(
                          padding: screenPadding,
                          child: SectionTitle(
                            title: 'أبرز البائعين والماركات',
                            eyebrow: 'موثّقون',
                            actionText: 'عرض الكل',
                            onAction: () => widget.onOpenTab(1),
                          ),
                        ),
                        const SizedBox(height: 4),
                        const Padding(
                          padding: screenPadding,
                          child: Text('متاجر مستقلة مختارة بعناية وفق تقييمات المشترين وجودة الخامات.', style: TextStyle(fontSize: 12.5, color: AppColors.muted, height: 1.7)),
                        ),
                        const SizedBox(height: 12),
                        SizedBox(
                          height: 142,
                          child: ListView.separated(
                            scrollDirection: Axis.horizontal,
                            padding: screenPadding,
                            itemCount: data!.brands.length > 8 ? 8 : data.brands.length,
                            separatorBuilder: (_, _) => const SizedBox(width: 10),
                            itemBuilder: (context, i) {
                              final b = data.brands[i];
                              return _SellerCard(
                                brand: b,
                                onTap: () => _openShop(brand: b.slug, title: b.name),
                              );
                            },
                          ),
                        ),
                        const SizedBox(height: 26),
                      ],
                      Padding(
                        padding: screenPadding,
                        child: const SectionTitle(
                          title: 'الأكثر مبيعاً وعروض اليوم',
                          eyebrow: 'مختارات خَيْط',
                        ),
                      ),
                      const SizedBox(height: 4),
                      const Padding(
                        padding: screenPadding,
                        child: Text('قطع مختارة من مختلف البائعين مع توصيل سريع وإرجاع مجاني خلال 14 يوماً.', style: TextStyle(fontSize: 12.5, color: AppColors.muted, height: 1.7)),
                      ),
                      const SizedBox(height: 12),
                      SizedBox(
                        height: 40,
                        child: ListView(
                          scrollDirection: Axis.horizontal,
                          padding: screenPadding,
                          children: [
                            _FilterChip(label: 'الكل', active: _filter == 'all', onTap: () => setState(() => _filter = 'all')),
                            const SizedBox(width: 8),
                            _FilterChip(label: 'عروض خاصة', active: _filter == 'offer', onTap: () => setState(() => _filter = 'offer')),
                            const SizedBox(width: 8),
                            _FilterChip(label: 'وصل حديثاً', active: _filter == 'new', onTap: () => setState(() => _filter = 'new')),
                            const SizedBox(width: 8),
                            _FilterChip(label: 'مختارات', active: _filter == 'featured', onTap: () => setState(() => _filter = 'featured')),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),
                      Padding(
                        padding: screenPadding,
                        child: _ProductGrid(products: _filteredProducts, onTap: _openProduct),
                      ),
                      if (_filteredProducts.isEmpty)
                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 24),
                          child: Center(child: Text('لا توجد منتجات في هذا التصنيف حالياً.', style: TextStyle(color: AppColors.muted))),
                        ),
                      const SizedBox(height: 24),
                      Padding(padding: screenPadding, child: _SellerCta(onTap: () => _openShop(title: 'المتجر'))),
                      const SizedBox(height: 24),
                      if ((data?.categories ?? const []).isNotEmpty) ...[
                        Padding(
                          padding: screenPadding,
                          child: SectionTitle(title: 'تسوّق حسب التصنيف', eyebrow: 'اكتشف', actionText: 'الكل', onAction: () => widget.onOpenTab(1)),
                        ),
                        const SizedBox(height: 12),
                        SizedBox(
                          height: 126,
                          child: ListView.separated(
                            scrollDirection: Axis.horizontal,
                            padding: screenPadding,
                            itemCount: data!.categories.length,
                            separatorBuilder: (_, _) => const SizedBox(width: 10),
                            itemBuilder: (context, i) {
                              final c = data.categories[i];
                              return _CategoryTile(category: c, onTap: () => _openShop(category: c.slug, title: c.name));
                            },
                          ),
                        ),
                        const SizedBox(height: 24),
                      ],
                      Padding(padding: screenPadding, child: _ShippingStrip(settings: data?.settings ?? PublicSettings())),
                      const SizedBox(height: 28),
                      const _HomeFooter(),
                    ],
                  ),
                ),
    );
  }
}

class _PromoStrip extends StatelessWidget {
  const _PromoStrip();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      color: const Color(0xFF2F312F),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
      child: Wrap(
        alignment: WrapAlignment.spaceBetween,
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: 10,
        runSpacing: 6,
        children: [
          const Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.local_shipping_outlined, size: 16, color: Color(0xFFFFAD4C)),
              SizedBox(width: 8),
              Text('شحن مجاني للطلبات فوق 250 د.إ', style: TextStyle(color: Color(0xFFF2F1EE), fontSize: 11.5, fontWeight: FontWeight.w600)),
            ],
          ),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('خصم أول طلب: ', style: TextStyle(color: Color(0xFFF2F1EE), fontSize: 11.5)),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(color: const Color(0xFFF4F3F0), borderRadius: BorderRadius.circular(4)),
                child: const Text('KHAYT15', style: TextStyle(color: Color(0xFF1A1C1A), fontSize: 11, fontWeight: FontWeight.w800, letterSpacing: 0.5)),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _SearchBox extends StatelessWidget {
  const _SearchBox({required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        height: 48,
        padding: const EdgeInsets.symmetric(horizontal: 14),
        decoration: BoxDecoration(color: AppColors.softFill, borderRadius: BorderRadius.circular(10), border: Border.all(color: AppColors.line)),
        child: const Row(
          children: [
            Expanded(child: Text('ابحث عن فساتين، قمصان، أو ماركات مستقلة...', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 13.5, color: Color(0xFF8B7171)))),
            SizedBox(width: 8),
            Icon(Icons.search_rounded, size: 21, color: AppColors.accent),
          ],
        ),
      ),
    );
  }
}

class _HeroBanner extends StatelessWidget {
  const _HeroBanner({required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(14),
        gradient: const LinearGradient(
          begin: AlignmentDirectional.topStart,
          end: AlignmentDirectional.bottomEnd,
          colors: [Color(0xFF2F312F), Color(0xFF5A2430), Color(0xFF7E0F26)],
        ),
        boxShadow: softShadow(),
      ),
      child: Stack(
        children: [
          Positioned(left: -20, bottom: -30, child: Container(width: 150, height: 150, decoration: BoxDecoration(shape: BoxShape.circle, color: AppColors.gold.withValues(alpha: 0.16)))),
          Positioned(left: 20, top: 18, child: Icon(Icons.checkroom_rounded, size: 52, color: Colors.white.withValues(alpha: 0.10))),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 24, 20, 22),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(color: const Color(0xFF885200), borderRadius: BorderRadius.circular(30)),
                  child: const Text('خصومات الموسم حتى 40%', style: TextStyle(color: Colors.white, fontSize: 11.5, fontWeight: FontWeight.w700)),
                ),
                const SizedBox(height: 14),
                const Text(
                  'إطلالات الموسم\nمن أرقى البوتيكات المستقلة',
                  style: TextStyle(color: Color(0xFFF2F1EE), fontSize: 26, fontWeight: FontWeight.w900, height: 1.35),
                ),
                const SizedBox(height: 10),
                const Text(
                  'تسوّق تشكيلات حصرية من الكتان والحرير والقطن الطبيعي مباشرة من عشرات المصممين.',
                  style: TextStyle(color: Color(0xFFF2F1EE), fontSize: 12.8, height: 1.75),
                ),
                const SizedBox(height: 18),
                FilledButton(
                  onPressed: onTap,
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.accent,
                    foregroundColor: Colors.white,
                    minimumSize: const Size(0, 46),
                    padding: const EdgeInsets.symmetric(horizontal: 20),
                    side: const BorderSide(color: Colors.white24),
                  ),
                  child: const Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text('تسوّق العروض الآن'),
                      SizedBox(width: 8),
                      Icon(Icons.arrow_back_rounded, size: 18),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SecondaryHero extends StatelessWidget {
  const _SecondaryHero({required this.product, required this.onTap});
  final Product? product;
  final ValueChanged<Product?> onTap;

  @override
  Widget build(BuildContext context) {
    final img = product?.image;
    return GestureDetector(
      onTap: () => onTap(product),
      child: Container(
        height: 210,
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(borderRadius: BorderRadius.circular(14), border: Border.all(color: AppColors.line), color: AppColors.softFill),
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (img != null && img.isNotEmpty)
              NetImage(url: img, fit: BoxFit.cover)
            else
              Container(color: const Color(0xFFE9E2DF)),
            Container(
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [Colors.transparent, Color(0x661A1C1A), Color(0xCC1A1C1A)],
                  stops: [0.2, 0.55, 1.0],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                    decoration: BoxDecoration(color: AppColors.green, borderRadius: BorderRadius.circular(30)),
                    child: const Text('وصل حديثاً • تشكيلة جديدة', style: TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w700)),
                  ),
                  const SizedBox(height: 10),
                  const Text('إصدارات الأزياء المعاصرة', style: TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w900, height: 1.3)),
                  const SizedBox(height: 6),
                  const Text('قصات مريحة وخامات عملية بتوقيع متاجر مختارة.', style: TextStyle(color: Color(0xFFF2F1EE), fontSize: 12.5, height: 1.6)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SellerCard extends StatelessWidget {
  const _SellerCard({required this.brand, required this.onTap});
  final Brand brand;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final initial = brand.name.trim().isNotEmpty ? brand.name.trim().characters.first : 'خ';
    final rating = const ['4.9', '4.8', '4.9', '4.7'][brand.id % 4];
    final reviews = const ['310', '245', '189', '154'][brand.id % 4];
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: 240,
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: AppColors.surface, borderRadius: BorderRadius.circular(12), border: Border.all(color: AppColors.line)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  width: 42,
                  height: 42,
                  decoration: BoxDecoration(color: AppColors.softFill, shape: BoxShape.circle, border: Border.all(color: AppColors.line)),
                  alignment: Alignment.center,
                  child: Text(initial, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: AppColors.charcoal)),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(brand.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800)),
                      const SizedBox(height: 2),
                      Text('${brand.productsCount} قطعة', style: const TextStyle(fontSize: 11.5, color: AppColors.muted)),
                    ],
                  ),
                ),
                const Icon(Icons.verified_rounded, size: 20, color: AppColors.green),
              ],
            ),
            const Spacer(),
            Container(height: 1, color: AppColors.line),
            const SizedBox(height: 10),
            Row(
              children: [
                const Icon(Icons.star_rounded, size: 16, color: AppColors.gold),
                const SizedBox(width: 4),
                Text(rating, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800)),
                const SizedBox(width: 4),
                Text('($reviews)', style: const TextStyle(fontSize: 11.5, color: AppColors.muted)),
                const Spacer(),
                const Text('تصفح المتجر', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: AppColors.accent)),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _FilterChip extends StatelessWidget {
  const _FilterChip({required this.label, required this.active, required this.onTap});
  final String label;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        decoration: BoxDecoration(
          color: active ? AppColors.accent : AppColors.surface,
          borderRadius: BorderRadius.circular(30),
          border: Border.all(color: active ? AppColors.accent : AppColors.line),
        ),
        child: Text(label, style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: active ? Colors.white : AppColors.charcoal)),
      ),
    );
  }
}

class _SellerCta extends StatelessWidget {
  const _SellerCta({required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(color: AppColors.softFill, borderRadius: BorderRadius.circular(14), border: Border.all(color: AppColors.line)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('لبائعي الملابس والعلامات المستقلة', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppColors.accent)),
          const SizedBox(height: 8),
          const Text('افتح متجرك على خَيْط ووصل لآلاف المتسوقين يومياً', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, height: 1.4)),
          const SizedBox(height: 8),
          const Text('نوفر لك لوحة تحكم متكاملة لإدارة المخزون، الشحن الموحّد، وتحصيل المدفوعات بأمان.', style: TextStyle(fontSize: 12.8, color: AppColors.muted, height: 1.8)),
          const SizedBox(height: 14),
          FilledButton(
            onPressed: onTap,
            style: FilledButton.styleFrom(minimumSize: const Size(0, 46), padding: const EdgeInsets.symmetric(horizontal: 20)),
            child: const Text('استكشف السوق'),
          ),
        ],
      ),
    );
  }
}

class _CategoryTile extends StatelessWidget {
  const _CategoryTile({required this.category, required this.onTap});

  final Category category;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: SizedBox(
        width: 86,
        child: Column(
          children: [
            Container(
              width: 74,
              height: 74,
              decoration: BoxDecoration(color: AppColors.softFill, shape: BoxShape.circle, border: Border.all(color: AppColors.line)),
              clipBehavior: Clip.antiAlias,
              child: category.image != null && category.image!.isNotEmpty
                  ? NetImage(url: category.image, iconSize: 30)
                  : Icon(categoryIcon(category.name), size: 30, color: AppColors.accent),
            ),
            const SizedBox(height: 7),
            Text(category.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700)),
            Text('${category.productsCount} قطعة', style: const TextStyle(fontSize: 10.5, color: AppColors.muted)),
          ],
        ),
      ),
    );
  }
}

IconData categoryIcon(String name) {
  if (name.contains('فستان')) return Icons.checkroom_rounded;
  if (name.contains('عباي') || name.contains('جلاب')) return Icons.dry_cleaning_rounded;
  if (name.contains('حقيب') || name.contains('شنط')) return Icons.shopping_bag_outlined;
  if (name.contains('حذاء') || name.contains('أحذية')) return Icons.ice_skating_outlined;
  if (name.contains('وشاح') || name.contains('شال') || name.contains(' scarf')) return Icons.gesture_rounded;
  if (name.contains('إكسسوار') || name.contains('اكسسوار') || name.contains('مجوهرات')) return Icons.diamond_outlined;
  return Icons.style_outlined;
}

class _ProductGrid extends StatelessWidget {
  const _ProductGrid({required this.products, required this.onTap});

  final List<Product> products;
  final ValueChanged<Product> onTap;

  @override
  Widget build(BuildContext context) {
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      padding: EdgeInsets.zero,
      itemCount: products.length,
      gridDelegate: productGridDelegate,
      itemBuilder: (context, i) {
        final p = products[i];
        return ProductCard(
          product: p,
          onTap: () => onTap(p),
        );
      },
    );
  }
}

class _ShippingStrip extends StatelessWidget {
  const _ShippingStrip({required this.settings});
  final PublicSettings settings;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.softFill,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.line),
      ),
      child: Row(
        children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(color: AppColors.surface, borderRadius: BorderRadius.circular(10), border: Border.all(color: AppColors.line)),
            child: const Icon(Icons.local_shipping_outlined, color: AppColors.accent, size: 22),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'شحن موحّد ${formatSyp(settings.shippingFee)} — مجاناً للطلبات فوق ${formatSyp(settings.freeShippingThreshold)}',
                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, height: 1.5),
                ),
                const SizedBox(height: 2),
                const Text(
                  'من مختلف البائعين: نقطة فرز واحدة، طرد واحد، وفاتورة شحن واحدة.',
                  style: TextStyle(fontSize: 11.5, color: AppColors.muted, height: 1.6),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _HomeFooter extends StatelessWidget {
  const _HomeFooter();

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          width: 46,
          height: 46,
          decoration: BoxDecoration(color: AppColors.accent, borderRadius: BorderRadius.circular(12)),
          child: const Icon(Icons.checkroom_rounded, color: Colors.white, size: 24),
        ),
        const SizedBox(height: 10),
        const Text('خَيْط', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900)),
        const SizedBox(height: 4),
        const Text(
          'سوق الأزياء متعدد البائعين • قطع مختارة • شحن موحّد • دفع آمن',
          textAlign: TextAlign.center,
          style: TextStyle(fontSize: 11.5, color: AppColors.muted, height: 1.7),
        ),
        const SizedBox(height: 14),
        Container(height: 1, color: AppColors.line, margin: const EdgeInsets.symmetric(horizontal: 40)),
        const SizedBox(height: 12),
        const Text('© 2026 منصة خَيْط. جميع الحقوق محفوظة', style: TextStyle(fontSize: 11, color: AppColors.muted)),
      ],
    );
  }
}
