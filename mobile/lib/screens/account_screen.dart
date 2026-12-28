import 'package:flutter/material.dart';

import '../core/theme.dart';
import '../widgets/common.dart';
import '../widgets/store_app_bar.dart';
import 'addresses_screen.dart';
import 'favorites_screen.dart';
import 'login_screen.dart';
import 'notifications_screen.dart';
import 'orders_screen.dart';
import 'register_screen.dart';
import 'returns_screen.dart';
import 'wallet_screen.dart';

/// تبويب «حسابي»: بوابة الضيف لتسجيل الدخول/إنشاء الحساب، أو لوحة حساب العميل
/// (طلباتي، المفضلة، العناوين، الاستبدال والإرجاع، الإشعارات، تسجيل الخروج).
class AccountScreen extends StatelessWidget {
  const AccountScreen({super.key, this.onOpenTab});

  final ValueChanged<int>? onOpenTab;

  Future<void> _open(BuildContext context, Widget screen) async {
    await Navigator.of(context).push(MaterialPageRoute(builder: (_) => screen));
  }

  Future<void> _logout(BuildContext context) async {
    final occonfirmed = await showDialog<bool>(
      context: context,
      builder: (otx) => AlertDialog(
        title: const Text('تسجيل الخروج', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
        content: const Text('هل تريد تسجيل الخروج من حسابك؟ ستبقى قطع السلة محفوظة على جهازك.', style: TextStyle(height: 1.8, fontSize: 13.5)),
        actions: [
          TextButton(onPressed: () => Navigator.of(otx).pop(false), child: const Text('تراجع')),
          TextButton(onPressed: () => Navigator.of(otx).pop(true), child: const Text('تسجيل الخروج', style: TextStyle(color: AppColors.red))),
        ],
      ),
    );
    if (occonfirmed != true || !context.mounted) return;
    await AppScope.of(context).logout();
    if (context.mounted) showAppSnack(context, 'تم تسجيل الخروج بنجاح');
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final user = state.user;

    return Scaffold(
      appBar: const StoreAppBar(title: 'حسابي'),
      body: user == null ? _buildGuest(context) : _buildLogged(context),
    );
  }

  Widget _buildGuest(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 18, 20, 32),
      children: [
        Container(
          padding: const EdgeInsets.fromLTRB(20, 26, 20, 22),
          decoration: BoxDecoration(
            color: AppColors.charcoal,
            borderRadius: BorderRadius.circular(24),
          ),
          child: Column(
            children: [
              Container(
                width: 72,
                height: 72,
                decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.08), shape: BoxShape.circle, border: Border.all(color: AppColors.gold.withValues(alpha: 0.6))),
                child: const Icon(Icons.diamond_outlined, size: 32, color: Color(0xFFE2C99B)),
              ),
              const SizedBox(height: 14),
              const Text('أهلاً بك في وساطة الأزياء', textAlign: TextAlign.center, style: TextStyle(color: Colors.white, fontSize: 19, fontWeight: FontWeight.w900)),
              const SizedBox(height: 8),
              Text(
                'سجّل الدخول أو أنشئ حساباً جديداً للاستفادة من تجربة شراء متكاملة: مفضلة متزامنة، طلبات قابلة للتتبّع بصرياً، واستبدال أو إرجاع بسهولة.',
                textAlign: TextAlign.center,
                style: TextStyle(color: Colors.white.withValues(alpha: 0.78), fontSize: 13, height: 1.9),
              ),
              const SizedBox(height: 20),
              FilledButton(
                onPressed: () => _open(context, const LoginScreen()),
                style: FilledButton.styleFrom(backgroundColor: AppColors.accent, foregroundColor: Colors.white),
                child: const Text('تسجيل الدخول'),
              ),
              const SizedBox(height: 10),
              OutlinedButton(
                onPressed: () => _open(context, const RegisterScreen()),
                style: OutlinedButton.styleFrom(foregroundColor: Colors.white, side: BorderSide(color: Colors.white.withValues(alpha: 0.4))),
                child: const Text('إنشاء حساب جديد'),
              ),
            ],
          ),
        ),
        const SizedBox(height: 22),
        const Text('ماذا يوفّر لك حسابك؟', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900)),
        const SizedBox(height: 12),
        const _FeatureTile(icon: Icons.favorite_border_rounded, title: 'مفضلة متزامنة', text: 'احفظي القطع التي تعجبك وتجدينها على جميع أجهزتك أينما سجّلت الدخول.'),
        const _FeatureTile(icon: Icons.local_shipping_outlined, title: 'تتبّع بصري للطلبات', text: 'قيد التأكيد من الوكالة ← مؤكد ← تجهيز ← نقطة فرز ← شحن ← تسليم، لحظة بلحظة.'),
        const _FeatureTile(icon: Icons.autorenew_rounded, title: 'استبدال المقاس والإرجاع', text: 'اطلبي استبدال المقاس أو الإرجاع من صفحة الطلب المُسلَّم وتابعي حالة الطلب.'),
        const _FeatureTile(icon: Icons.call_split_rounded, title: 'طرد واحد وشحن موحّد', text: 'حتى لو كانت قطعك من عدة وكالات، تصلك في طرد واحد برسوم شحن واحدة.'),
        const SizedBox(height: 10),
        Center(
          child: TextButton(
            onPressed: () => onOpenTab?.call(0),
            child: const Text('متابعة التسوّق كزائر'),
          ),
        ),
      ],
    );
  }

  Widget _buildLogged(BuildContext context) {
    final state = AppScope.of(context);
    final user = state.user!;
    final isStaff = user.role == 'agency' || user.role == 'admin';
    final initial = user.name.trim().isNotEmpty ? user.name.trim().substring(0, 1) : '؟';

    return RefreshIndicator(
      color: AppColors.accent,
      onRefresh: () async {
        await state.refreshProfile();
        await state.loadFavorites();
        await state.refreshUnread();
      },
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              gradient: const LinearGradient(colors: [Color(0xFF262626), Color(0xFF1C1C1C)], begin: Alignment.topRight, end: Alignment.bottomLeft),
              borderRadius: BorderRadius.circular(22),
            ),
            child: Row(
              children: [
                Container(
                  width: 58,
                  height: 58,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: AppColors.gold.withValues(alpha: 0.22),
                    shape: BoxShape.circle,
                    border: Border.all(color: AppColors.gold.withValues(alpha: 0.7)),
                  ),
                  child: Text(initial, style: const TextStyle(color: Color(0xFFECD7B4), fontSize: 24, fontWeight: FontWeight.w900)),
                ),
                const SizedBox(width: 13),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(user.name, style: const TextStyle(color: Colors.white, fontSize: 17.5, fontWeight: FontWeight.w900)),
                      const SizedBox(height: 3),
                      Text(user.email, textDirection: TextDirection.ltr, style: TextStyle(color: Colors.white.withValues(alpha: 0.72), fontSize: 12)),
                      if (user.phone != null && user.phone!.isNotEmpty) ...[
                        const SizedBox(height: 2),
                        Text(user.phone!, textDirection: TextDirection.ltr, style: TextStyle(color: Colors.white.withValues(alpha: 0.72), fontSize: 12)),
                      ],
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(20)),
                  child: Text(
                    user.role == 'admin' ? 'الإدارة' : (user.role == 'agency' ? 'وكالة' : 'عميل'),
                    style: const TextStyle(color: Color(0xFFECD7B4), fontSize: 11.5, fontWeight: FontWeight.w800),
                  ),
                ),
              ],
            ),
          ),
          if (isStaff) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: AppColors.amberSoft, borderRadius: BorderRadius.circular(14)),
              child: const Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.info_outline_rounded, size: 18, color: AppColors.amber),
                  SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'حسابك إداري/وكالة. لوحة تحكم الوكالات والإدارة الكاملة متاحة عبر نسخة الويب من المنصة (الطلبات، المنتجات، التسويات والتقارير).',
                      style: TextStyle(fontSize: 12, color: AppColors.amber, fontWeight: FontWeight.w600, height: 1.7),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 16),
          const _SectionLabel('طلباتي وحسابي'),
          _MenuCard(
            children: [
              _MenuItem(
                icon: Icons.receipt_long_outlined,
                title: 'طلباتي',
                subtitle: 'تتبّع طلباتك بصرياً وأدر الاستبدال والإرجاع',
                onTap: () => _open(context, const OrdersScreen()),
              ),
              _MenuItem(
                icon: Icons.favorite_border_rounded,
                title: 'المفضلة',
                subtitle: 'القطع المحفوظة والمتزامنة على جميع أجهزتك',
                badge: state.favoriteIds.isEmpty ? null : '${state.favoriteIds.length}',
                onTap: () => _open(context, const FavoritesScreen()),
              ),
              _MenuItem(
                icon: Icons.location_on_outlined,
                title: 'عناويني',
                subtitle: 'عناوين التوصيل المحفوظة',
                onTap: () => _open(context, const AddressesScreen()),
              ),
              if (!isStaff)
                _MenuItem(
                  icon: Icons.account_balance_wallet_outlined,
                  title: 'المحفظة',
                  subtitle: 'الرصيد وحركات الدفع والاسترداد',
                  onTap: () => _open(context, const WalletScreen()),
                ),
              _MenuItem(
                icon: Icons.autorenew_rounded,
                title: 'الاستبدال والإرجاع',
                subtitle: 'طلبات استبدال المقاس والإرجاع وحالتها',
                onTap: () => _open(context, const ReturnsScreen()),
              ),
              _MenuItem(
                icon: Icons.notifications_none_rounded,
                title: 'الإشعارات',
                subtitle: 'تحديثات الطلبات والعروض',
                badge: state.unreadCount == 0 ? null : (state.unreadCount > 99 ? '99+' : '${state.unreadCount}'),
                onTap: () => _open(context, const NotificationsScreen()),
                isLast: true,
              ),
            ],
          ),
          const SizedBox(height: 16),
          const _SectionLabel('عن المنصة'),
          _MenuCard(
            children: [
              _InfoMenuItem(
                icon: Icons.local_shipping_outlined,
                title: 'الشحن الموحّد',
                value: state.settings.freeShippingThreshold > 0
                    ? 'شحن موحّد ${_syp(state.settings.shippingFee)} — مجاني للطلبات فوق ${_syp(state.settings.freeShippingThreshold)}. طرد واحد لكل الطلب مهما تعدّدت الوكالات.'
                    : 'شحن موحّد ${_syp(state.settings.shippingFee)} — طرد واحد لكل الطلب مهما تعدّدت الوكالات.',
              ),
              _InfoMenuItem(
                icon: Icons.autorenew_rounded,
                title: 'سياسة الاستبدال والإرجاع',
                value: state.settings.sizeExchangePolicy.trim().isNotEmpty
                    ? state.settings.sizeExchangePolicy.trim()
                    : 'يمكنك طلب استبدال المقاس أو الإرجاع خلال المدة المحددة بعد استلام الطلب، بشرط أن تكون القطعة بحالتها الأصلية مع البطاقات، عبر صفحة الطلب في حسابك.',
              ),
              if (state.settings.supportPhone.trim().isNotEmpty)
                _InfoMenuItem(
                  icon: Icons.support_agent_rounded,
                  title: 'خدمة العملاء',
                  value: state.settings.supportPhone,
                  isLast: true,
                ),
            ],
          ),
          const SizedBox(height: 16),
          OutlinedButton.icon(
            onPressed: () => _logout(context),
            style: OutlinedButton.styleFrom(foregroundColor: AppColors.red, side: const BorderSide(color: AppColors.red)),
            icon: const Icon(Icons.logout_rounded, size: 19),
            label: const Text('تسجيل الخروج'),
          ),
          const SizedBox(height: 14),
          Center(
            child: Text(
              '${state.settings.platformName} • نسخة التطبيق 1.0.0',
              style: const TextStyle(fontSize: 11.5, color: AppColors.muted),
            ),
          ),
        ],
      ),
    );
  }

  static String _syp(double v) {
    final whole = v == v.roundToDouble();
    return '${whole ? v.round() : v.toStringAsFixed(2)} ل.س';
  }
}

class _FeatureTile extends StatelessWidget {
  const _FeatureTile({required this.icon, required this.title, required this.text});

  final IconData icon;
  final String title;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 9),
      padding: const EdgeInsets.all(13),
      decoration: cardDecoration(radius: 16),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(color: AppColors.softFill, borderRadius: BorderRadius.circular(12)),
            child: Icon(icon, size: 20, color: AppColors.accent),
          ),
          const SizedBox(width: 11),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800)),
                const SizedBox(height: 2),
                Text(text, style: const TextStyle(fontSize: 12.5, color: AppColors.muted, height: 1.7)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SectionLabel extends StatelessWidget {
  const _SectionLabel(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(right: 4, bottom: 8),
      child: Text(text, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: AppColors.muted)),
    );
  }
}

class _MenuCard extends StatelessWidget {
  const _MenuCard({required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: cardDecoration(),
      clipBehavior: Clip.antiAlias,
      child: Column(children: children),
    );
  }
}

class _MenuItem extends StatelessWidget {
  const _MenuItem({required this.icon, required this.title, this.subtitle, this.badge, required this.onTap, this.isLast = false});

  final IconData icon;
  final String title;
  final String? subtitle;
  final String? badge;
  final VoidCallback onTap;
  final bool isLast;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
            child: Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(color: AppColors.softFill, borderRadius: BorderRadius.circular(12)),
                  child: Icon(icon, size: 20, color: AppColors.charcoal),
                ),
                const SizedBox(width: 11),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800)),
                      if (subtitle != null) ...[
                        const SizedBox(height: 2),
                        Text(subtitle!, style: const TextStyle(fontSize: 11.5, color: AppColors.muted, height: 1.5)),
                      ],
                    ],
                  ),
                ),
                if (badge != null)
                  Container(
                    constraints: const BoxConstraints(minWidth: 24),
                    padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(color: AppColors.accent, borderRadius: BorderRadius.circular(20)),
                    child: Text(badge!, style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w800)),
                  ),
                const SizedBox(width: 6),
                const Icon(Icons.arrow_back_ios_new_rounded, size: 14, color: Color(0xFFB5AEA5)),
              ],
            ),
          ),
        ),
        if (!isLast) const Divider(indent: 64, endIndent: 14),
      ],
    );
  }
}

class _InfoMenuItem extends StatelessWidget {
  const _InfoMenuItem({required this.icon, required this.title, required this.value, this.isLast = false});

  final IconData icon;
  final String title;
  final String value;
  final bool isLast;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(color: AppColors.softFill, borderRadius: BorderRadius.circular(12)),
                child: Icon(icon, size: 20, color: AppColors.accent),
              ),
              const SizedBox(width: 11),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 3),
                    Text(value, style: const TextStyle(fontSize: 12.5, color: AppColors.muted, height: 1.8)),
                  ],
                ),
              ),
            ],
          ),
        ),
        if (!isLast) const Divider(indent: 64, endIndent: 14),
      ],
    );
  }
}

