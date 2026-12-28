import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import '../widgets/marketplace_reviews.dart';
import '../widgets/store_app_bar.dart';
import 'cart_screen.dart';
import 'login_screen.dart';

/// صفحة المنتج: معرض الصور، الماركة والاسم والسعر فقط في الأعلى،
/// اختيار اللون والمقاس مع التوفر الفوري، وزر «أضف إلى السلة» في منطقة الإبهام.
class ProductScreen extends StatefulWidget {
  const ProductScreen({super.key, required this.slug});

  final String slug;

  @override
  State<ProductScreen> createState() => _ProductScreenState();
}

class _ProductScreenState extends State<ProductScreen> {
  ProductDetailData? _data;
  bool _loading = true;
  String? _error;

  String _color = '';
  String _size = '';
  int _qty = 1;
  int _imageIndex = 0;
  final PageController _pageController = PageController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    if (mounted) setState(() => _error = null);
    try {
      final res = await AppScope.of(context).api.get('/products/${Uri.encodeComponent(widget.slug)}', auth: false);
      if (!mounted) return;
      final data = ProductDetailData.fromJson(asMap(res['data']));
      final variants = data.product.variants;
      final def = variants.where((v) => v.isPurchasable).isNotEmpty ? variants.firstWhere((v) => v.isPurchasable) : (variants.isNotEmpty ? variants.first : null);
      setState(() {
        _data = data;
        _color = def?.color ?? '';
        _size = def?.size ?? '';
        _qty = 1;
        _imageIndex = 0;
        _loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.statusCode == 404 ? 'هذا المنتج غير متوفر أو تم إيقافه.' : e.message;
        _loading = false;
      });
    }
  }

  String _defaultSizeFor(String color, {String? preferred}) {
    final list = (_data?.product.variants ?? const <Variant>[]).where((v) => v.color == color).toList();
    if (list.isEmpty) return '';
    if (preferred != null && preferred.isNotEmpty && list.any((v) => v.size == preferred && v.isPurchasable)) return preferred;
    final purchasable = list.where((v) => v.isPurchasable);
    return purchasable.isNotEmpty ? purchasable.first.size : list.first.size;
  }

  void _selectColor(String color) {
    setState(() {
      _color = color;
      _size = _defaultSizeFor(color, preferred: _size);
      _qty = 1;
    });
  }

  Future<void> _toggleFavorite(Product product) async {
    final state = AppScope.of(context);
    if (!state.isLoggedIn) {
      showAppSnack(context, 'سجّل الدخول لحفظ مفضلتك ومزامنتها على جميع أجهزتك.');
      await Navigator.of(context).push(MaterialPageRoute(builder: (_) => const LoginScreen()));
      return;
    }
    try {
      final fav = await state.toggleFavorite(product.id);
      if (!mounted) return;
      showAppSnack(context, fav ? 'تمت الإضافة إلى المفضلة' : 'تمت الإزالة من المفضلة');
    } on ApiException catch (e) {
      if (!mounted) return;
      showAppSnack(context, e.message, error: true);
    }
  }

  void _addToCart(Product product, Variant variant) {
    final state = AppScope.of(context);
    state.addToCart(
      CartLine(
        variantId: variant.id,
        productId: product.id,
        slug: product.slug,
        name: product.name,
        brand: product.brand?.name ?? '',
        image: product.image,
        size: variant.size,
        color: variant.color,
        price: variant.priceOverride ?? product.price,
        maxStock: variant.stockQuantity,
        storeName: product.store?.name,
      ),
      _qty,
    );
    final messenger = ScaffoldMessenger.of(context);
    messenger
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(
        backgroundColor: AppColors.charcoal,
        duration: const Duration(seconds: 4),
        content: Text('تمت إضافة «${product.name}» (${variant.size} • ${variant.color}) إلى السلة', style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600)),
        action: SnackBarAction(
          label: 'عرض السلة',
          textColor: const Color(0xFFE8D9BE),
          onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const CartScreen(standalone: true))),
        ),
      ));
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final product = _data?.product;
    final related = _data?.related ?? const <Product>[];

    return Scaffold(
      appBar: StoreAppBar(
        actions: [
          if (product != null)
            IconButton(
              tooltip: 'المفضلة',
              onPressed: () => _toggleFavorite(product),
              icon: Icon(
                state.isFavorite(product.id) ? Icons.favorite_rounded : Icons.favorite_border_rounded,
                color: state.isFavorite(product.id) ? AppColors.accent : AppColors.charcoal,
              ),
            ),
        ],
      ),
      body: _loading
          ? const LoadingView()
          : _error != null || product == null
              ? ErrorRetry(message: _error ?? 'تعذّر تحميل المنتج', onRetry: _load)
              : _buildContent(product, related),
      bottomNavigationBar: (!_loading && product != null) ? _buildBottomBar(product) : null,
    );
  }

  Widget _buildContent(Product product, List<Product> related) {
    final state = AppScope.of(context);
    final variants = product.variants;
    final images = product.images;

    // الألوان من الخيارات ثم من ملخص المنتج
    final colorMap = <String, String?>{};
    for (final v in variants) {
      colorMap.putIfAbsent(v.color, () => v.colorHex);
    }
    for (final c in product.availableColors) {
      colorMap.putIfAbsent(c.name, () => c.hex);
    }
    final colors = colorMap.entries.map((e) => (name: e.key, hex: e.value)).toList();

    final colorVariants = variants.where((v) => v.color == _color).toList();
    final sizes = <String>[];
    for (final v in colorVariants) {
      if (!sizes.contains(v.size)) sizes.add(v.size);
    }
    Variant? variant;
    for (final v in colorVariants) {
      if (v.size == _size) {
        variant = v;
        break;
      }
    }

    final unitPrice = variant?.priceOverride ?? product.price;
    final compareAt = product.compareAtPrice;
    final off = discountPercent(unitPrice, compareAt);
    final stock = variant?.stockQuantity ?? 0;
    final purchasable = variant?.isPurchasable ?? false;

    final policy = _data!.sizeExchangePolicy.trim().isNotEmpty ? _data!.sizeExchangePolicy.trim() : state.settings.sizeExchangePolicy;

    return ListView(
      padding: const EdgeInsets.only(bottom: 28),
      children: [
        // ------------------------------ Gallery ------------------------------
        AspectRatio(
          aspectRatio: 1,
          child: Stack(
            children: [
              Container(
                color: AppColors.softFill,
                child: images.isEmpty
                    ? const NetImage(url: '')
                    : PageView.builder(
                        controller: _pageController,
                        itemCount: images.length,
                        onPageChanged: (i) => setState(() => _imageIndex = i),
                        itemBuilder: (context, i) => NetImage(url: images[i], iconSize: 64),
                      ),
              ),
              if (off.isNotEmpty)
                Positioned(
                  top: 14,
                  right: 16,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                    decoration: BoxDecoration(color: AppColors.accent, borderRadius: BorderRadius.circular(30)),
                    child: Text('خصم $off', style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w800)),
                  ),
                ),
              if (images.length > 1)
                Positioned(
                  bottom: 14,
                  left: 0,
                  right: 0,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: List.generate(
                      images.length,
                      (i) => AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        margin: const EdgeInsets.symmetric(horizontal: 3),
                        width: _imageIndex == i ? 20 : 7,
                        height: 7,
                        decoration: BoxDecoration(
                          color: _imageIndex == i ? AppColors.charcoal : AppColors.charcoal.withValues(alpha: 0.25),
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                    ),
                  ),
                ),
              if (!product.inStock)
                Positioned.fill(
                  child: Container(
                    color: Colors.white.withValues(alpha: 0.45),
                    alignment: Alignment.center,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                      decoration: BoxDecoration(color: AppColors.charcoal, borderRadius: BorderRadius.circular(30)),
                      child: const Text('نفدت الكمية حالياً', style: TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w700)),
                    ),
                  ),
                ),
            ],
          ),
        ),

        Padding(
          padding: const EdgeInsets.fromLTRB(16, 18, 16, 0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // ------------------------------ Brand / name / price only ------------------------------
              if (product.brand != null)
                Text(
                  product.brand!.name,
                  style: const TextStyle(fontSize: 12.5, color: AppColors.gold, fontWeight: FontWeight.w800, letterSpacing: 0.8),
                ),
              const SizedBox(height: 5),
              Text(product.name, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900, height: 1.4, letterSpacing: -0.2)),
              const SizedBox(height: 10),
              Row(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  Text(formatSyp(unitPrice), style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900)),
                  if (compareAt != null && compareAt > unitPrice) ...[
                    const SizedBox(width: 10),
                    Text(formatSyp(compareAt), style: const TextStyle(fontSize: 14, color: AppColors.muted, decoration: TextDecoration.lineThrough)),
                  ],
                ],
              ),
              const SizedBox(height: 6),
              Text('السعر شامل ضريبة القيمة المضافة', style: const TextStyle(fontSize: 11.5, color: AppColors.muted)),
              const SizedBox(height: 16),
              const Divider(),
              const SizedBox(height: 16),

              // ------------------------------ Instant availability ------------------------------
              _AvailabilityBanner(variant: variant, stock: stock, purchasable: purchasable),

              // ------------------------------ Colors ------------------------------
              if (colors.isNotEmpty) ...[
                const SizedBox(height: 20),
                Row(
                  children: [
                    const Text('اللون', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800)),
                    const SizedBox(width: 8),
                    Text(_color, style: const TextStyle(fontSize: 13.5, color: AppColors.muted, fontWeight: FontWeight.w600)),
                  ],
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 10,
                  runSpacing: 10,
                  children: colors.map((c) {
                    final selected = c.name == _color;
                    final inStock = variants.any((v) => v.color == c.name && v.isPurchasable);
                    final swatch = _parseHex(c.hex) ?? const Color(0xFFC9BFB2);
                    return GestureDetector(
                      onTap: () => _selectColor(c.name),
                      child: Tooltip(
                        message: c.name,
                        child: Container(
                          padding: const EdgeInsets.all(3),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: selected ? AppColors.charcoal : Colors.transparent, width: 2),
                          ),
                          child: Stack(
                            alignment: Alignment.center,
                            children: [
                              Container(
                                width: 34,
                                height: 34,
                                decoration: BoxDecoration(color: swatch, shape: BoxShape.circle, border: Border.all(color: Colors.black12)),
                              ),
                              if (!inStock)
                                Container(
                                  width: 34,
                                  height: 34,
                                  decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.55), shape: BoxShape.circle),
                                ),
                              if (!inStock) const Icon(Icons.block_rounded, size: 18, color: AppColors.muted),
                              if (selected && inStock) const Icon(Icons.check_rounded, size: 17, color: Colors.white),
                            ],
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),
                const SizedBox(height: 6),
                Text('الألوان: ${colors.map((c) => c.name).join('، ')}', style: const TextStyle(fontSize: 11.5, color: AppColors.muted)),
              ],

              // ------------------------------ Sizes ------------------------------
              if (sizes.isNotEmpty) ...[
                const SizedBox(height: 20),
                Row(
                  children: [
                    const Text('المقاس', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800)),
                    const SizedBox(width: 8),
                    Text(_size, style: const TextStyle(fontSize: 13.5, color: AppColors.muted, fontWeight: FontWeight.w600)),
                  ],
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: sizes.map((s) {
                    final v = colorVariants.where((x) => x.size == s).toList();
                    final vv = v.isNotEmpty ? v.first : null;
                    final available = vv?.isPurchasable ?? false;
                    final selected = s == _size;
                    return GestureDetector(
                      onTap: available
                          ? () => setState(() {
                                _size = s;
                                _qty = 1;
                              })
                          : null,
                      child: Container(
                        constraints: const BoxConstraints(minWidth: 52),
                        height: 48,
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: selected ? AppColors.charcoal : (available ? AppColors.surface : AppColors.softFill),
                          borderRadius: BorderRadius.circular(13),
                          border: Border.all(color: selected ? AppColors.charcoal : AppColors.line, width: 1.3),
                        ),
                        child: Text(
                          s,
                          style: TextStyle(
                            fontSize: 14.5,
                            fontWeight: FontWeight.w700,
                            color: selected ? Colors.white : (available ? AppColors.charcoal : const Color(0xFFB5AEA5)),
                            decoration: available ? null : TextDecoration.lineThrough,
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),
                const SizedBox(height: 8),
                Text(
                  'المقاسات غير المتوفرة تظهر مشطوبة — اختاري لوناً آخر أو حجماً بديلاً.',
                  style: const TextStyle(fontSize: 11.5, color: AppColors.muted, height: 1.6),
                ),
              ],

              // ------------------------------ Qty ------------------------------
              if (purchasable) ...[
                const SizedBox(height: 20),
                Row(
                  children: [
                    const Text('الكمية', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800)),
                    const Spacer(),
                    _QtyStepper(
                      value: _qty,
                      max: stock <= 0 ? 1 : (stock > 20 ? 20 : stock),
                      onChanged: (v) => setState(() => _qty = v),
                    ),
                  ],
                ),
              ],

              const SizedBox(height: 20),
              const Divider(),
              const SizedBox(height: 16),

              // ------------------------------ Description ------------------------------
              const Text('عن القطعة', style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              Text(
                product.description?.trim().isNotEmpty == true
                    ? product.description!
                    : '${product.name}${product.brand != null ? ' من ماركة ${product.brand!.name}' : ''} — قطعة مختارة بعناية من وكالاتنا الموثوقة.',
                style: const TextStyle(fontSize: 13.5, color: Color(0xFF4A4641), height: 1.9),
              ),
              const SizedBox(height: 14),
              AppCard(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                child: Column(
                  children: [
                    if (product.brand != null) InfoRow(label: 'الماركة', value: product.brand!.name),
                    if (product.category != null) InfoRow(label: 'التصنيف', value: product.category!.name),
                    if (product.store != null) InfoRow(label: 'الوكالة', value: '${product.store!.name}${product.store!.city != null ? ' — ${product.store!.city}' : ''}'),
                    if (sizes.isNotEmpty) InfoRow(label: 'المقاسات', value: sizes.join('، ')),
                    InfoRow(label: 'الشحن', value: 'موحّد ${formatSyp(state.settings.shippingFee)} — مجاني فوق ${formatSyp(state.settings.freeShippingThreshold)}'),
                  ],
                ),
              ),

              // ------------------------------ Policy ------------------------------
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: const Color(0xFFF4EFE7),
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: const Color(0xFFE7DCCB)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Row(
                      children: [
                        Icon(Icons.autorenew_rounded, size: 19, color: AppColors.accent),
                        SizedBox(width: 8),
                        Text('سياسة الاستبدال والإرجاع', style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800)),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      policy.isNotEmpty
                          ? policy
                          : 'يمكنك طلب استبدال المقاس أو الإرجاع خلال المدة المحددة بعد استلام الطلب، بشرط أن تكون القطعة بحالتها الأصلية مع البطاقات. يُرسل الطلب من صفحة الطلب في حسابك ثم توافق الوكالة ويُرتّب شحن الاستبدال.',
                      style: const TextStyle(fontSize: 12.5, color: Color(0xFF4A4641), height: 1.9),
                    ),
                  ],
                ),
              ),

              if (_data!.sellerTrust.values.any((value) => value is num)) ...[
                const SizedBox(height: 12),
                AppCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('أداء الوكالة خلال 90 يوماً', style: Theme.of(context).textTheme.titleMedium),
                  Wrap(spacing: 8, children: [
                    for (final badge in (_data!.sellerTrust['badges'] as List? ?? [])) Chip(label: Text(asString(badge))),
                  ]),
                  if (_data!.sellerTrust['on_time_shipping_rate'] != null)
                    InfoRow(label: 'الشحن في الموعد', value: '${_data!.sellerTrust['on_time_shipping_rate']}%'),
                  if (_data!.sellerTrust['response_hours'] != null)
                    InfoRow(label: 'متوسط الاستجابة', value: '${_data!.sellerTrust['response_hours']} ساعة'),
                  if (_data!.sellerTrust['return_rate'] != null)
                    InfoRow(label: 'معدل الإرجاع', value: '${_data!.sellerTrust['return_rate']}%'),
                ])),
              ],
              const SizedBox(height: 12),
              MarketplaceReviews(key: ValueKey(product.slug), slug: product.slug),

              // ------------------------------ Trust strip ------------------------------
              const SizedBox(height: 14),
              Row(
                children: [
                  Expanded(child: _TrustTile(icon: Icons.verified_outlined, title: 'تأكيد التوفر', text: 'قبل تجهيز الطلب')),
                  const SizedBox(width: 8),
                  Expanded(child: _TrustTile(icon: Icons.inventory_2_outlined, title: 'نقطة فرز واحدة', text: 'طرد واحد لكل الطلب')),
                  const SizedBox(width: 8),
                  Expanded(child: _TrustTile(icon: Icons.local_shipping_outlined, title: 'شحن موحّد', text: 'مجاني فوق ${formatSyp(state.settings.freeShippingThreshold)}')),
                ],
              ),
            ],
          ),
        ),

        // ------------------------------ Related ------------------------------
        if (related.isNotEmpty) ...[
          const SizedBox(height: 26),
          const Padding(padding: screenPadding, child: SectionTitle(title: 'قطع مشابهة', eyebrow: 'قد يعجبك أيضاً')),
          const SizedBox(height: 12),
          SizedBox(
            height: 320,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: screenPadding,
              itemCount: related.length,
              separatorBuilder: (_, _) => const SizedBox(width: 12),
              itemBuilder: (context, i) {
                final p = related[i];
                return SizedBox(
                  width: 158,
                  child: ProductCard(
                    product: p,
                    favorite: state.isFavorite(p.id),
                    onFavorite: () => _toggleFavorite(p),
                    onTap: () => Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => ProductScreen(slug: p.slug))),
                  ),
                );
              },
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildBottomBar(Product product) {
    final colorVariants = product.variants.where((v) => v.color == _color).toList();
    Variant? variant;
    for (final v in colorVariants) {
      if (v.size == _size) {
        variant = v;
        break;
      }
    }
    final purchasable = variant?.isPurchasable ?? false;
    final stock = variant?.stockQuantity ?? 0;

    return Container(
      decoration: BoxDecoration(
        color: AppColors.surface,
        border: const Border(top: BorderSide(color: AppColors.line)),
        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.06), blurRadius: 16, offset: const Offset(0, -4))],
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
          child: Row(
            children: [
              Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    purchasable ? (stock <= 3 ? 'متبقي $stock فقط' : 'متوفر فوراً') : (variant == null ? 'اختاري المقاس' : 'غير متوفر'),
                    style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: purchasable ? (stock <= 3 ? AppColors.amber : AppColors.green) : AppColors.red),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    purchasable ? '$_size • $_color × $_qty' : 'جرّبي خياراً آخر',
                    style: const TextStyle(fontSize: 11.5, color: AppColors.muted),
                  ),
                ],
              ),
              const SizedBox(width: 12),
              Expanded(
                child: FilledButton.icon(
                  onPressed: purchasable ? () => _addToCart(product, variant!) : null,
                  icon: const Icon(Icons.shopping_bag_outlined, size: 20),
                  label: const Text('أضف إلى السلة'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  static Color? _parseHex(String? hex) {
    if (hex == null) return null;
    var value = hex.trim().replaceAll('#', '');
    if (value.length == 3) value = value.split('').map((c) => '$c$c').join();
    if (value.length == 6) value = 'FF$value';
    if (value.length != 8) return null;
    final parsed = int.tryParse(value, radix: 16);
    return parsed == null ? null : Color(parsed);
  }
}

class _AvailabilityBanner extends StatelessWidget {
  const _AvailabilityBanner({required this.variant, required this.stock, required this.purchasable});

  final Variant? variant;
  final int stock;
  final bool purchasable;

  @override
  Widget build(BuildContext context) {
    late final IconData icon;
    late final Color color;
    late final Color bg;
    late final String text;

    if (variant == null) {
      icon = Icons.touch_app_outlined;
      color = AppColors.muted;
      bg = AppColors.softFill;
      text = 'اختاري المقاس واللون لعرض التوفر الفوري';
    } else if (!variant!.isAvailable) {
      icon = Icons.pause_circle_outline_rounded;
      color = AppColors.red;
      bg = AppColors.redSoft;
      text = 'غير متوفر حالياً — أوقفت الوكالة هذا الخيار مؤقتاً';
    } else if (stock <= 0) {
      icon = Icons.remove_shopping_cart_outlined;
      color = AppColors.red;
      bg = AppColors.redSoft;
      text = 'نفدت الكمية — جرّبي مقاساً أو لوناً آخر';
    } else if (stock <= 3) {
      icon = Icons.local_fire_department_outlined;
      color = AppColors.amber;
      bg = AppColors.amberSoft;
      text = 'متبقي $stock فقط — اطلبيه الآن';
    } else {
      icon = Icons.check_circle_outline_rounded;
      color = AppColors.green;
      bg = AppColors.greenSoft;
      text = 'متوفر — جاهز للطلب';
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(14)),
      child: Row(
        children: [
          Icon(icon, size: 19, color: color),
          const SizedBox(width: 8),
          Expanded(child: Text(text, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: color, height: 1.5))),
        ],
      ),
    );
  }
}

class _TrustTile extends StatelessWidget {
  const _TrustTile({required this.icon, required this.title, required this.text});

  final IconData icon;
  final String title;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 12),
      decoration: cardDecoration(radius: 14),
      child: Column(
        children: [
          Icon(icon, size: 21, color: AppColors.accent),
          const SizedBox(height: 6),
          Text(title, textAlign: TextAlign.center, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, height: 1.4)),
          const SizedBox(height: 2),
          Text(text, textAlign: TextAlign.center, style: const TextStyle(fontSize: 10.5, color: AppColors.muted, height: 1.5)),
        ],
      ),
    );
  }
}

class _QtyStepper extends StatelessWidget {
  const _QtyStepper({required this.value, required this.max, required this.onChanged});

  final int value;
  final int max;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(border: Border.all(color: AppColors.line), borderRadius: BorderRadius.circular(12), color: AppColors.surface),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          _StepperButton(icon: Icons.remove_rounded, onTap: value > 1 ? () => onChanged(value - 1) : null),
          SizedBox(width: 34, child: Text('$value', textAlign: TextAlign.center, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800))),
          _StepperButton(icon: Icons.add_rounded, onTap: value < max ? () => onChanged(value + 1) : null),
        ],
      ),
    );
  }
}

class _StepperButton extends StatelessWidget {
  const _StepperButton({required this.icon, this.onTap});

  final IconData icon;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      child: SizedBox(
        width: 40,
        height: 40,
        child: Icon(icon, size: 19, color: onTap == null ? const Color(0xFFC9C2B9) : AppColors.charcoal),
      ),
    );
  }
}
