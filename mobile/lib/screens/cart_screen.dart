import 'package:flutter/material.dart';

import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import '../widgets/store_app_bar.dart';
import 'checkout_screen.dart';
import 'login_screen.dart';

/// سلة التسوق: تعديل الكميات، ملخص الشحن الموحّد، والانتقال لإتمام الطلب في صفحة واحدة.
class CartScreen extends StatelessWidget {
  const CartScreen({super.key, this.onOpenTab, this.standalone = false});

  final ValueChanged<int>? onOpenTab;
  final bool standalone;

  Future<void> _goCheckout(BuildContext context) async {
    final state = AppScope.of(context);
    if (state.cart.isEmpty) return;
    if (!state.isLoggedIn) {
      final ok = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => const LoginScreen()));
      if (ok != true || !context.mounted) return;
    }
    await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => const CheckoutScreen()));
  }

  void _continueShopping(BuildContext context) {
    if (standalone) {
      Navigator.of(context).pop();
    } else if (onOpenTab != null) {
      onOpenTab!(0);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final cart = state.cart;
    final subtotal = state.cartSubtotal;
    final shipping = state.shippingFor(subtotal, 0);
    final threshold = state.settings.freeShippingThreshold;
    final remainingForFree = threshold - subtotal;

    return Scaffold(
      appBar: StoreAppBar(title: 'سلة التسوق'),
      body: cart.isEmpty
          ? EmptyState(
              icon: Icons.shopping_bag_outlined,
              title: 'سلتك فارغة',
              text: 'اكتشفي قطعنا المختارة بعناية من وكالات موثوقة وأضيفي ما يعجبك إلى السلة.',
              actionLabel: 'تسوّقي الآن',
              onAction: () => _continueShopping(context),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
              children: [
                Row(
                  children: [
                    Text('${state.cartCount} قطعة في السلة', style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800)),
                    const Spacer(),
                    GestureDetector(
                      onTap: () {
                        if (cart.isEmpty) return;
                        showDialog<void>(
                          context: context,
                          builder: (ctx) => AlertDialog(
                            title: const Text('إفراغ السلة', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                            content: const Text('هل تريد إزالة جميع القطع من السلة؟'),
                            actions: [
                              TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('تراجع')),
                              TextButton(
                                onPressed: () {
                                  Navigator.of(ctx).pop();
                                  state.clearCart();
                                },
                                child: const Text('إفراغ', style: TextStyle(color: AppColors.red)),
                              ),
                            ],
                          ),
                        );
                      },
                      child: const Text('إفراغ السلة', style: TextStyle(fontSize: 12.5, color: AppColors.muted, fontWeight: FontWeight.w600)),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                for (final line in cart) Padding(padding: const EdgeInsets.only(bottom: 10), child: _CartLineCard(line: line)),
                const SizedBox(height: 6),
                AppCard(
                  child: Column(
                    children: [
                      InfoRow(label: 'مجموع القطع', value: formatSyp(subtotal)),
                      InfoRow(
                        label: 'الشحن الموحّد',
                        value: shipping == 0 ? 'مجاني' : formatSyp(shipping),
                        valueColor: shipping == 0 ? AppColors.green : null,
                        bold: true,
                      ),
                      const SizedBox(height: 6),
                      const Divider(),
                      const SizedBox(height: 6),
                      InfoRow(label: 'الإجمالي', value: formatSyp(subtotal + shipping), bold: true),
                      if (threshold > 0 && remainingForFree > 0) ...[
                        const SizedBox(height: 8),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                          decoration: BoxDecoration(color: AppColors.amberSoft, borderRadius: BorderRadius.circular(12)),
                          child: Row(
                            children: [
                              const Icon(Icons.local_shipping_outlined, size: 18, color: AppColors.amber),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  'أضيفي بقيمة ${formatSyp(remainingForFree)} للحصول على شحن مجاني',
                                  style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: AppColors.amber, height: 1.5),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ] else if (threshold > 0 && cart.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                          decoration: BoxDecoration(color: AppColors.greenSoft, borderRadius: BorderRadius.circular(12)),
                          child: const Row(
                            children: [
                              Icon(Icons.check_circle_outline_rounded, size: 18, color: AppColors.green),
                              SizedBox(width: 8),
                              Expanded(
                                child: Text('رائع! شحن طلبك مجاني', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: AppColors.green)),
                              ),
                            ],
                          ),
                        ),
                      ],
                      const SizedBox(height: 12),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                        decoration: BoxDecoration(color: AppColors.softFill, borderRadius: BorderRadius.circular(12)),
                        child: const Text(
                          'مهما تعدّدت الوكالات في طلبك: تُجمع القطع في نقطة فرز واحدة وتصلك في طرد واحد وفاتورة شحن واحدة. يمكنك إدخال كود الخصم في صفحة إتمام الطلب.',
                          style: TextStyle(fontSize: 12, color: AppColors.muted, height: 1.8),
                        ),
                      ),
                      const SizedBox(height: 14),
                      FilledButton.icon(
                        onPressed: () => _goCheckout(context),
                        icon: const Icon(Icons.lock_outline_rounded, size: 19),
                        label: const Text('إتمام الشراء'),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                OutlinedButton(onPressed: () => _continueShopping(context), child: const Text('متابعة التسوّق')),
              ],
            ),
    );
  }
}

class _CartLineCard extends StatelessWidget {
  const _CartLineCard({required this.line});

  final CartLine line;

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final max = line.maxStock <= 0 ? 20 : (line.maxStock > 20 ? 20 : line.maxStock);
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: cardDecoration(),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: SizedBox(width: 84, height: 108, child: NetImage(url: line.image, iconSize: 28)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (line.brand.isNotEmpty) Text(line.brand, style: const TextStyle(fontSize: 11.5, color: AppColors.gold, fontWeight: FontWeight.w700)),
                const SizedBox(height: 2),
                Text(line.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, height: 1.45)),
                const SizedBox(height: 4),
                Text('المقاس: ${line.size} • اللون: ${line.color}', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(child: Text(formatSyp(line.price), style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800))),
                    _MiniQty(
                      value: line.qty,
                      max: max,
                      onChanged: (v) => state.updateQty(line.variantId, v),
                    ),
                    const SizedBox(width: 4),
                    InkWell(
                      onTap: () => state.removeFromCart(line.variantId),
                      borderRadius: BorderRadius.circular(8),
                      child: const Padding(
                        padding: EdgeInsets.all(6),
                        child: Icon(Icons.delete_outline_rounded, size: 20, color: AppColors.muted),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _MiniQty extends StatelessWidget {
  const _MiniQty({required this.value, required this.max, required this.onChanged});

  final int value;
  final int max;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(border: Border.all(color: AppColors.line), borderRadius: BorderRadius.circular(10), color: AppColors.warmWhite),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          InkWell(
            onTap: () => onChanged(value - 1),
            child: const SizedBox(width: 30, height: 32, child: Icon(Icons.remove_rounded, size: 16)),
          ),
          SizedBox(width: 22, child: Text('$value', textAlign: TextAlign.center, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800))),
          InkWell(
            onTap: value < max ? () => onChanged(value + 1) : null,
            child: SizedBox(width: 30, height: 32, child: Icon(Icons.add_rounded, size: 16, color: value < max ? AppColors.charcoal : const Color(0xFFC9C2B9))),
          ),
        ],
      ),
    );
  }
}
