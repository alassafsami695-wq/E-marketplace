import 'package:flutter/material.dart';

import '../core/theme.dart';
import '../screens/login_screen.dart';
import '../screens/notifications_screen.dart';
import 'common.dart';

/// الشريط العلوي المختصر للمتجر: شعار خَيْط في المنتصف + الإشعارات.
class StoreAppBar extends StatelessWidget implements PreferredSizeWidget {
  const StoreAppBar({super.key, this.title, this.showBrand = false, this.actions = const [], this.bottom});

  final String? title;
  final bool showBrand;
  final List<Widget> actions;
  final PreferredSizeWidget? bottom;

  @override
  Size get preferredSize => Size.fromHeight(kToolbarHeight + (bottom?.preferredSize.height ?? 0));

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    return AppBar(
      backgroundColor: AppColors.warmWhite,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      automaticallyImplyLeading: false,
      leadingWidth: 52,
      leading: Navigator.of(context).canPop()
          ? const Center(child: BackArrowButton())
          : null,
      centerTitle: true,
      title: showBrand
          ? Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(color: AppColors.accent, borderRadius: BorderRadius.circular(8)),
                  child: const Icon(Icons.checkroom_rounded, color: Colors.white, size: 20),
                ),
                const SizedBox(width: 10),
                const Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('خَيْط', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, letterSpacing: 0, color: AppColors.charcoal, height: 1.1)),
                    SizedBox(height: 2),
                    Text('سوق الأزياء', style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600, color: AppColors.muted, height: 1.1)),
                  ],
                ),
              ],
            )
          : Text(title ?? '', style: const TextStyle(fontSize: 17.5, fontWeight: FontWeight.w800)),
      actions: [
        ...actions,
        IconButton(
          tooltip: 'الإشعارات',
          onPressed: () {
            if (!state.isLoggedIn) {
              showAppSnack(context, 'سجّل الدخول لمتابعة إشعاراتك وطلباتك.');
              Navigator.of(context).push(MaterialPageRoute(builder: (_) => const LoginScreen()));
              return;
            }
            Navigator.of(context).push(MaterialPageRoute(builder: (_) => const NotificationsScreen()));
          },
          icon: Stack(
            clipBehavior: Clip.none,
            children: [
              const Icon(Icons.notifications_none_rounded, size: 26, color: AppColors.charcoal),
              if (state.isLoggedIn && state.unreadCount > 0)
                Positioned(
                  top: -3,
                  right: -4,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
                    constraints: const BoxConstraints(minWidth: 17),
                    decoration: BoxDecoration(color: AppColors.accent, borderRadius: BorderRadius.circular(20)),
                    child: Text(
                      state.unreadCount > 99 ? '99+' : '${state.unreadCount}',
                      textAlign: TextAlign.center,
                      style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w800, height: 1.3),
                    ),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(width: 4),
      ],
      bottom: bottom,
    );
  }
}
