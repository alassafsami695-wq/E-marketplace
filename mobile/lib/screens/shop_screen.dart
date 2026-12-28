import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import '../widgets/store_app_bar.dart';
import 'home_screen.dart' show productGridDelegate;
import 'product_screen.dart';

const Map<String, String> _sortOptions = {
  'newest': 'الأحدث أولاً',
  'popular': 'الأكثر رواجاً',
  'price_asc': 'السعر: من الأقل للأعلى',
  'price_desc': 'السعر: من الأعلى للأقل',
};

const List<String> _sizeOrder = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46', 'One Size', 'Free Size'];

/// شاشة عرض المنتجات مع الفلاتر الذكية (الماركة، التصنيف، المقاس، اللون، السعر) والترتيب والبحث.
class ShopScreen extends StatefulWidget {
  const ShopScreen({super.key, this.title = 'المتجر', this.brandSlug, this.categorySlug, this.initialQuery});

  final String title;
  final String? brandSlug;
  final String? categorySlug;
  final String? initialQuery;

  @override
  State<ShopScreen> createState() => _ShopScreenState();
}

class _ShopScreenState extends State<ShopScreen> {
  final TextEditingController _searchController = TextEditingController();

  List<Brand> _brands = [];
  List<Category> _categories = [];
  List<String> _allSizes = [];
  List<ProductColor> _allColors = [];

  final Set<String> _selectedBrands = {};
  final Set<String> _selectedCategories = {};
  final Set<String> _selectedSizes = {};
  final Set<String> _selectedColors = {};
  double? _minPrice;
  double? _maxPrice;
  String _sort = 'newest';
  String _query = '';

  final List<Product> _products = [];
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
    if (widget.brandSlug != null) _selectedBrands.add(widget.brandSlug!);
    if (widget.categorySlug != null) _selectedCategories.add(widget.categorySlug!);
    if (widget.initialQuery != null) {
      _query = widget.initialQuery!;
      _searchController.text = widget.initialQuery!;
    }
    _scrollController.addListener(() {
      if (_scrollController.position.pixels >= _scrollController.position.maxScrollExtent - 300 && !_loadingMore && _page < _lastPage) {
        _loadMore();
      }
    });
    WidgetsBinding.instance.addPostFrameCallback((_) => _initialLoad());
  }

  @override
  void dispose() {
    _searchController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _initialLoad() async {
    final api = AppScope.of(context).api;
    try {
      final results = await Future.wait([
        api.get('/brands', auth: false),
        api.get('/categories', auth: false),
        api.get('/products', query: {'per_page': 48}, auth: false),
      ]);
      if (!mounted) return;
      final facets = asMapList(results[2]['data']).map(Product.fromJson).toList();
      final sizeSet = <String>{};
      final colorMap = <String, String?>{};
      for (final p in facets) {
        for (final v in p.variants) {
          if (v.isAvailable && v.stockQuantity > 0) {
            sizeSet.add(v.size);
            colorMap.putIfAbsent(v.color, () => v.colorHex);
          }
        }
      }
      final sizes = sizeSet.toList()
        ..sort((a, b) {
          final ia = _sizeOrder.indexOf(a);
          final ib = _sizeOrder.indexOf(b);
          if (ia != -1 && ib != -1) return ia - ib;
          if (ia != -1) return -1;
          if (ib != -1) return 1;
          return a.compareTo(b);
        });
      setState(() {
        _brands = asMapList(results[0]['data']).map(Brand.fromJson).toList();
        _categories = asMapList(results[1]['data']).map(Category.fromJson).toList();
        _allSizes = sizes;
        _allColors = colorMap.entries.map((e) => ProductColor(name: e.key, hex: e.value)).toList();
      });
    } catch (_) {
      // الفلاتر اختيارية — نكمل بتحميل المنتجات حتى لو فشل جلبها.
    }
    await _loadProducts(reset: true);
  }

  Map<String, dynamic> _buildQuery(int page) {
    final q = <String, dynamic>{'per_page': 12, 'page': page, 'sort': _sort};
    if (_query.trim().isNotEmpty) q['q'] = _query.trim();
    if (_selectedBrands.isNotEmpty) q['brand'] = _selectedBrands.join(',');
    if (_selectedCategories.isNotEmpty) q['category'] = _selectedCategories.join(',');
    if (_selectedSizes.isNotEmpty) q['size'] = _selectedSizes.join(',');
    if (_selectedColors.isNotEmpty) q['color'] = _selectedColors.join(',');
    if (_minPrice != null) q['min_price'] = _minPrice;
    if (_maxPrice != null) q['max_price'] = _maxPrice;
    return q;
  }

  Future<void> _loadProducts({bool reset = false}) async {
    final api = AppScope.of(context).api;
    if (reset) {
      setState(() {
        _loading = true;
        _error = null;
        _page = 1;
      });
    }
    try {
      final res = await api.get('/products', query: _buildQuery(reset ? 1 : _page), auth: false);
      if (!mounted) return;
      final items = asMapList(res['data']).map(Product.fromJson).toList();
      final meta = asMap(res['meta']);
      setState(() {
        if (reset) _products.clear();
        _products.addAll(items);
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
    await _loadProducts();
  }

  int get _activeFiltersCount {
    var count = 0;
    if (widget.brandSlug == null || !_selectedBrands.contains(widget.brandSlug)) count += _selectedBrands.length;
    if (widget.categorySlug == null || !_selectedCategories.contains(widget.categorySlug)) count += _selectedCategories.length;
    count += _selectedSizes.length + _selectedColors.length;
    if (_minPrice != null) count += 1;
    if (_maxPrice != null) count += 1;
    return count;
  }

  Future<void> _openFilters() async {
    final tempBrands = Set<String>.from(_selectedBrands);
    final tempCategories = Set<String>.from(_selectedCategories);
    final tempSizes = Set<String>.from(_selectedSizes);
    final tempColors = Set<String>.from(_selectedColors);
    final minCtrl = TextEditingController(text: _minPrice?.toString() ?? '');
    final maxCtrl = TextEditingController(text: _maxPrice?.toString() ?? '');

    final applied = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.warmWhite,
      builder: (ctx) {
        return StatefulBuilder(builder: (ctx, setSheet) {
          Widget sectionTitle(String text) => Padding(
                padding: const EdgeInsets.only(bottom: 8, top: 16),
                child: Text(text, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800)),
              );
          Widget chips<T>(List<T> items, Set<String> selected, String Function(T) valueOf, String Function(T) labelOf, {Color? Function(T)? swatchOf}) {
            return Wrap(
              spacing: 8,
              runSpacing: 8,
              children: items.map((item) {
                final value = valueOf(item);
                final isSelected = selected.contains(value);
                return FilterChip(
                  label: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (swatchOf != null) ...[
                        Container(width: 12, height: 12, decoration: BoxDecoration(color: swatchOf(item), shape: BoxShape.circle, border: Border.all(color: Colors.black12))),
                        const SizedBox(width: 6),
                      ],
                      Text(labelOf(item)),
                    ],
                  ),
                  selected: isSelected,
                  showCheckmark: swatchOf == null,
                  checkmarkColor: Colors.white,
                  selectedColor: AppColors.charcoal,
                  backgroundColor: AppColors.surface,
                  side: BorderSide(color: isSelected ? AppColors.charcoal : AppColors.line),
                  labelStyle: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: isSelected ? Colors.white : AppColors.charcoal),
                  onSelected: (on) {
                    setSheet(() {
                      if (on) {
                        selected.add(value);
                      } else {
                        selected.remove(value);
                      }
                    });
                  },
                );
              }).toList(),
            );
          }

          return SafeArea(
            top: false,
            child: Padding(
              padding: EdgeInsets.only(bottom: MediaQuery.of(ctx).viewInsets.bottom),
              child: DraggableScrollableSheet(
                expand: false,
                initialChildSize: 0.86,
                minChildSize: 0.5,
                maxChildSize: 0.94,
                builder: (ctx, scrollController) => Column(
                  children: [
                    const SizedBox(height: 10),
                    Container(width: 42, height: 4, decoration: BoxDecoration(color: AppColors.line, borderRadius: BorderRadius.circular(10))),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
                      child: Row(
                        children: [
                          const Icon(Icons.tune_rounded, size: 20, color: AppColors.accent),
                          const SizedBox(width: 8),
                          const Expanded(child: Text('الفلاتر الذكية', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900))),
                          TextButton(
                            onPressed: () {
                              setSheet(() {
                                tempBrands.clear();
                                tempCategories.clear();
                                tempSizes.clear();
                                tempColors.clear();
                                minCtrl.clear();
                                maxCtrl.clear();
                              });
                            },
                            child: const Text('مسح الكل'),
                          ),
                        ],
                      ),
                    ),
                    Expanded(
                      child: ListView(
                        controller: scrollController,
                        padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                        children: [
                          if (_brands.isNotEmpty) ...[
                            sectionTitle('الماركة'),
                            chips<Brand>(_brands, tempBrands, (b) => b.slug, (b) => '${b.name} (${b.productsCount})'),
                          ],
                          if (_categories.isNotEmpty) ...[
                            sectionTitle('التصنيف'),
                            chips<Category>(_categories, tempCategories, (c) => c.slug, (c) => c.name),
                          ],
                          if (_allSizes.isNotEmpty) ...[
                            sectionTitle('المقاس'),
                            chips<String>(_allSizes, tempSizes, (s) => s, (s) => s),
                          ],
                          if (_allColors.isNotEmpty) ...[
                            sectionTitle('اللون'),
                            chips<ProductColor>(_allColors, tempColors, (c) => c.name, (c) => c.name, swatchOf: (c) => _hexColor(c.hex)),
                          ],
                          sectionTitle('السعر (ل.س)'),
                          Row(
                            children: [
                              Expanded(
                                child: TextField(
                                  controller: minCtrl,
                                  keyboardType: TextInputType.number,
                                  decoration: const InputDecoration(labelText: 'من', hintText: '0', isDense: true),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: TextField(
                                  controller: maxCtrl,
                                  keyboardType: TextInputType.number,
                                  decoration: const InputDecoration(labelText: 'إلى', hintText: 'بدون حد', isDense: true),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                        ],
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
                      decoration: const BoxDecoration(color: AppColors.surface, border: Border(top: BorderSide(color: AppColors.line))),
                      child: Row(
                        children: [
                          Expanded(
                            child: OutlinedButton(
                              onPressed: () {
                                minCtrl.clear();
                                maxCtrl.clear();
                                setSheet(() {
                                  tempBrands.clear();
                                  tempCategories.clear();
                                  tempSizes.clear();
                                  tempColors.clear();
                                });
                              },
                              child: const Text('إعادة ضبط'),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            flex: 2,
                            child: FilledButton(
                              onPressed: () {
                                final minV = double.tryParse(minCtrl.text.trim());
                                final maxV = double.tryParse(maxCtrl.text.trim());
                                if (minV != null && maxV != null && minV > maxV) {
                                  Navigator.of(ctx).pop(false);
                                  WidgetsBinding.instance.addPostFrameCallback((_) {
                                    if (mounted) showAppSnack(context, 'الحد الأدنى للسعر يجب أن يكون أقل من الحد الأعلى.', error: true);
                                  });
                                  return;
                                }
                                _minPrice = minV;
                                _maxPrice = maxV;
                                Navigator.of(ctx).pop(true);
                              },
                              child: const Text('تطبيق الفلاتر'),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        });
      },
    );

    if (applied == true) {
      _selectedBrands
        ..clear()
        ..addAll(tempBrands);
      _selectedCategories
        ..clear()
        ..addAll(tempCategories);
      _selectedSizes
        ..clear()
        ..addAll(tempSizes);
      _selectedColors
        ..clear()
        ..addAll(tempColors);
      await _loadProducts(reset: true);
    }
    minCtrl.dispose();
    maxCtrl.dispose();
  }

  Future<void> _openSort() async {
    await showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(height: 14),
            const Text('ترتيب النتائج', style: TextStyle(fontSize: 16.5, fontWeight: FontWeight.w900)),
            const SizedBox(height: 8),
            for (final entry in _sortOptions.entries)
              ListTile(
                title: Text(entry.value, style: TextStyle(fontSize: 14.5, fontWeight: entry.key == _sort ? FontWeight.w800 : FontWeight.w600, color: entry.key == _sort ? AppColors.accent : AppColors.charcoal)),
                trailing: entry.key == _sort ? const Icon(Icons.check_rounded, color: AppColors.accent) : null,
                onTap: () {
                  Navigator.of(ctx).pop();
                  if (_sort != entry.key) {
                    _sort = entry.key;
                    _loadProducts(reset: true);
                  }
                },
              ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }

  void _submitSearch(String value) {
    setState(() => _query = value);
    _loadProducts(reset: true);
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);

    return Scaffold(
      appBar: StoreAppBar(
        title: widget.title,
        actions: [
          IconButton(tooltip: 'ترتيب', onPressed: _openSort, icon: const Icon(Icons.swap_vert_rounded)),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _searchController,
                    textInputAction: TextInputAction.search,
                    onSubmitted: _submitSearch,
                    decoration: InputDecoration(
                      hintText: 'ابحثي عن منتج أو ماركة...',
                      prefixIcon: const Icon(Icons.search_rounded, size: 21, color: AppColors.muted),
                      isDense: true,
                      suffixIcon: _searchController.text.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.close_rounded, size: 18),
                              onPressed: () {
                                _searchController.clear();
                                _submitSearch('');
                              },
                            )
                          : null,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Stack(
                  clipBehavior: Clip.none,
                  children: [
                    OutlinedButton.icon(
                      onPressed: _openFilters,
                      style: OutlinedButton.styleFrom(minimumSize: const Size(0, 48), padding: const EdgeInsets.symmetric(horizontal: 12)),
                      icon: const Icon(Icons.tune_rounded, size: 19),
                      label: const Text('فلترة'),
                    ),
                    if (_activeFiltersCount > 0)
                      Positioned(
                        top: -6,
                        right: -6,
                        child: Container(
                          width: 20,
                          height: 20,
                          alignment: Alignment.center,
                          decoration: const BoxDecoration(color: AppColors.accent, shape: BoxShape.circle),
                          child: Text('$_activeFiltersCount', style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w800)),
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.fromLTRB(16, 2, 16, 8),
            child: Row(
              children: [
                Text('$_total نتيجة', style: const TextStyle(fontSize: 12.5, color: AppColors.muted, fontWeight: FontWeight.w600)),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    _activeFiltersCount > 0 ? '• $_activeFiltersCount فلتر مفعّل' : '• ${_sortOptions[_sort] ?? ''}',
                    style: const TextStyle(fontSize: 12, color: AppColors.muted),
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                if (_activeFiltersCount > 0)
                  GestureDetector(
                    onTap: () {
                      _selectedBrands.clear();
                      _selectedCategories.clear();
                      _selectedSizes.clear();
                      _selectedColors.clear();
                      _minPrice = null;
                      _maxPrice = null;
                      _loadProducts(reset: true);
                    },
                    child: const Text('مسح الفلاتر', style: TextStyle(fontSize: 12.5, color: AppColors.accent, fontWeight: FontWeight.w700)),
                  ),
              ],
            ),
          ),
          const Divider(),
          Expanded(
            child: _loading
                ? const LoadingView(label: 'جارٍ تحميل القطع...')
                : _error != null && _products.isEmpty
                    ? ErrorRetry(message: _error!, onRetry: () => _loadProducts(reset: true))
                    : _products.isEmpty
                        ? ListView(
                            children: const [
                              SizedBox(height: 60),
                              EmptyState(icon: Icons.search_off_rounded, title: 'لا توجد نتائج مطابقة', text: 'جرّبي تعديل الفلاتر أو البحث بكلمة أخرى.'),
                            ],
                          )
                        : RefreshIndicator(
                            color: AppColors.accent,
                            onRefresh: () => _loadProducts(reset: true),
                            child: ListView(
                              controller: _scrollController,
                              padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
                              children: [
                                GridView.builder(
                                  shrinkWrap: true,
                                  physics: const NeverScrollableScrollPhysics(),
                                  padding: EdgeInsets.zero,
                                  itemCount: _products.length,
                                  gridDelegate: productGridDelegate,
                                  itemBuilder: (context, i) {
                                    final p = _products[i];
                                    return ProductCard(
                                      product: p,
                                      favorite: state.isFavorite(p.id),
                                      onFavorite: () async {
                                        if (!state.isLoggedIn) {
                                          showAppSnack(context, 'سجّل الدخول لحفظ مفضلتك.');
                                          return;
                                        }
                                        try {
                                          final fav = await state.toggleFavorite(p.id);
                                          if (context.mounted) showAppSnack(context, fav ? 'تمت الإضافة إلى المفضلة' : 'تمت الإزالة من المفضلة');
                                        } on ApiException catch (e) {
                                          if (context.mounted) showAppSnack(context, e.message, error: true);
                                        }
                                      },
                                      onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => ProductScreen(slug: p.slug))),
                                    );
                                  },
                                ),
                                const SizedBox(height: 18),
                                if (_loadingMore)
                                  const Center(child: SizedBox(width: 24, height: 24, child: CircularProgressIndicator(strokeWidth: 2.2, color: AppColors.accent)))
                                else if (_page < _lastPage)
                                  OutlinedButton(onPressed: _loadMore, child: const Text('عرض المزيد'))
                                else
                                  Center(child: Text('وصلتِ إلى نهاية النتائج • $_total قطعة', style: const TextStyle(fontSize: 12, color: AppColors.muted))),
                              ],
                            ),
                          ),
          ),
        ],
      ),
    );
  }

  static Color _hexColor(String? hex) {
    if (hex == null) return const Color(0xFFC9BFB2);
    var value = hex.trim().replaceAll('#', '');
    if (value.length == 3) value = value.split('').map((c) => '$c$c').join();
    if (value.length == 6) value = 'FF$value';
    final parsed = value.length == 8 ? int.tryParse(value, radix: 16) : null;
    return parsed == null ? const Color(0xFFC9BFB2) : Color(parsed);
  }
}
