import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/app_state.dart';
import '../core/format.dart';
import '../core/models.dart';
import '../core/theme.dart';

/// يوفر الوصول إلى حالة التطبيق لكل الشاشات (مع إعادة البناء عند التغيير).
class AppScope extends InheritedNotifier<AppState> {
  const AppScope({super.key, required AppState state, required super.child}) : super(notifier: state);

  static AppState of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<AppScope>();
    assert(scope != null, 'AppScope غير موجود في شجرة الواجهات');
    return scope!.notifier!;
  }
}

void showAppSnack(BuildContext context, String message, {bool error = false}) {
  final messenger = ScaffoldMessenger.maybeOf(context);
  if (messenger == null) return;
  messenger
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(
      backgroundColor: error ? AppColors.red : AppColors.charcoal,
      content: Text(message, style: const TextStyle(color: Colors.white, fontSize: 13.5, fontWeight: FontWeight.w600, height: 1.5)),
      duration: Duration(seconds: error ? 4 : 2),
    ));
}

Color toneColor(String tone) {
  switch (tone) {
    case 'success':
      return AppColors.green;
    case 'warning':
      return AppColors.amber;
    case 'danger':
      return AppColors.red;
    case 'info':
      return AppColors.blue;
    case 'accent':
      return AppColors.accent;
    default:
      return AppColors.muted;
  }
}

Color toneBackground(String tone) {
  switch (tone) {
    case 'success':
      return AppColors.greenSoft;
    case 'warning':
      return AppColors.amberSoft;
    case 'danger':
      return AppColors.redSoft;
    case 'info':
      return AppColors.blueSoft;
    case 'accent':
      return const Color(0xFFF7E9EB);
    default:
      return AppColors.softFill;
  }
}

/// شارة حالة ملوّنة (حالة الطلب، الاعتماد، الإرجاع...).
class StatusPill extends StatelessWidget {
  const StatusPill({super.key, required this.status, required this.label, this.compact = false});

  final String status;
  final String label;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final tone = statusTone(status);
    return Container(
      padding: EdgeInsets.symmetric(horizontal: compact ? 8 : 10, vertical: compact ? 4 : 5),
      decoration: BoxDecoration(color: toneBackground(tone), borderRadius: BorderRadius.circular(30)),
      child: Text(
        label,
        style: TextStyle(color: toneColor(tone), fontSize: compact ? 11 : 12, fontWeight: FontWeight.w700, height: 1.2),
      ),
    );
  }
}

/// صورة منتج من الشبكة مع بديل أنيق عند الفشل أو التحميل.
class NetImage extends StatelessWidget {
  const NetImage({super.key, required this.url, this.fit = BoxFit.cover, this.iconSize = 38});

  final String? url;
  final BoxFit fit;
  final double iconSize;

  @override
  Widget build(BuildContext context) {
    final resolved = resolveApiUrl(url);
    if (resolved.isEmpty) return _placeholder();
    return Image.network(
      resolved,
      fit: fit,
      width: double.infinity,
      height: double.infinity,
      loadingBuilder: (context, child, progress) {
        if (progress == null) return child;
        return Container(
          color: AppColors.softFill,
          alignment: Alignment.center,
          child: const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.gold)),
        );
      },
      errorBuilder: (context, error, stack) => _placeholder(),
    );
  }

  Widget _placeholder() => Container(
        color: AppColors.softFill,
        alignment: Alignment.center,
        child: Icon(Icons.checkroom_outlined, size: iconSize, color: const Color(0xFFC9BFB2)),
      );
}

/// بطاقة منتج نظيفة: صورة بنسبة ثابتة، اسم الماركة بخط صغير، اسم المنتج، السعر فقط.
class ProductCard extends StatelessWidget {
  const ProductCard({super.key, required this.product, required this.onTap, this.onFavorite, this.favorite = false});

  final Product product;
  final VoidCallback onTap;
  final VoidCallback? onFavorite;
  final bool favorite;

  @override
  Widget build(BuildContext context) {
    final hasCompare = product.compareAtPrice != null && product.compareAtPrice! > product.price;
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AspectRatio(
            aspectRatio: 3 / 4,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Container(
                    decoration: BoxDecoration(color: AppColors.softFill, borderRadius: BorderRadius.circular(16)),
                    child: NetImage(url: product.image),
                  ),
                  if (!product.inStock)
                    Container(
                      color: Colors.black.withValues(alpha: 0.38),
                      alignment: Alignment.center,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                        decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.94), borderRadius: BorderRadius.circular(30)),
                        child: const Text('نفدت الكمية', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppColors.charcoal)),
                      ),
                    ),
                  if (onFavorite != null)
                    Positioned(
                      top: 8,
                      left: 8,
                      child: GestureDetector(
                        onTap: onFavorite,
                        behavior: HitTestBehavior.opaque,
                        child: Container(
                          width: 34,
                          height: 34,
                          decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.92), shape: BoxShape.circle, boxShadow: softShadow()),
                          child: Icon(
                            favorite ? Icons.favorite_rounded : Icons.favorite_border_rounded,
                            size: 18,
                            color: favorite ? AppColors.accent : AppColors.charcoal,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 9),
          if (product.brand != null)
            Text(
              product.brand!.name,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 11.5, color: AppColors.muted, fontWeight: FontWeight.w600, letterSpacing: 0.3),
            ),
          const SizedBox(height: 2),
          Text(
            product.name,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, height: 1.45, color: AppColors.charcoal),
          ),
          const SizedBox(height: 5),
          Row(
            children: [
              Flexible(
                child: Text(
                  formatSyp(product.minPrice),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: AppColors.accent),
                ),
              ),
              if (hasCompare) ...[
                const SizedBox(width: 6),
                Flexible(
                  child: Text(
                    formatSyp(product.compareAtPrice!),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 11.5, color: AppColors.muted, decoration: TextDecoration.lineThrough),
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }
}

class EmptyState extends StatelessWidget {
  const EmptyState({super.key, required this.icon, required this.title, this.text, this.actionLabel, this.onAction});

  final IconData icon;
  final String title;
  final String? text;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 40),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 76,
              height: 76,
              decoration: const BoxDecoration(color: AppColors.softFill, shape: BoxShape.circle),
              child: Icon(icon, size: 34, color: AppColors.gold),
            ),
            const SizedBox(height: 16),
            Text(title, textAlign: TextAlign.center, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
            if (text != null && text!.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(text!, textAlign: TextAlign.center, style: const TextStyle(fontSize: 13.5, color: AppColors.muted, height: 1.7)),
            ],
            if (actionLabel != null && onAction != null) ...[
              const SizedBox(height: 18),
              SizedBox(
                width: 200,
                child: FilledButton(onPressed: onAction, child: Text(actionLabel!)),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class LoadingView extends StatelessWidget {
  const LoadingView({super.key, this.label = 'جارٍ التحميل...'});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const SizedBox(width: 26, height: 26, child: CircularProgressIndicator(strokeWidth: 2.4, color: AppColors.accent)),
          const SizedBox(height: 12),
          Text(label, style: const TextStyle(fontSize: 13, color: AppColors.muted)),
        ],
      ),
    );
  }
}

class ErrorRetry extends StatelessWidget {
  const ErrorRetry({super.key, required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return EmptyState(
      icon: Icons.wifi_off_rounded,
      title: 'تعذّر تحميل البيانات',
      text: message,
      actionLabel: 'إعادة المحاولة',
      onAction: onRetry,
    );
  }
}

class SectionTitle extends StatelessWidget {
  const SectionTitle({super.key, required this.title, this.eyebrow, this.actionText, this.onAction});

  final String title;
  final String? eyebrow;
  final String? actionText;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (eyebrow != null)
                Text(eyebrow!, style: const TextStyle(fontSize: 12, color: AppColors.gold, fontWeight: FontWeight.w700, letterSpacing: 0.6)),
              const SizedBox(height: 3),
              Text(title, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800, letterSpacing: -0.2)),
            ],
          ),
        ),
        if (actionText != null && onAction != null)
          GestureDetector(
            onTap: onAction,
            behavior: HitTestBehavior.opaque,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(actionText!, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.accent)),
                  const SizedBox(width: 2),
                  const Icon(Icons.arrow_back_rounded, size: 17, color: AppColors.accent),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

/// شريط تتبّع الطلب البصري (قيد التأكيد ← مؤكد ← قيد التجهيز ← نقطة الفرز ← تم الشحن ← تم التسليم).
class OrderTimeline extends StatelessWidget {
  const OrderTimeline({super.key, required this.steps, this.cancelled = false});

  final List<OrderStep> steps;
  final bool cancelled;

  @override
  Widget build(BuildContext context) {
    if (steps.isEmpty) return const SizedBox.shrink();
    return Column(
      children: [
        for (var i = 0; i < steps.length; i++) _buildRow(steps[i], i == 0, i == steps.length - 1),
      ],
    );
  }

  Widget _buildRow(OrderStep step, bool isFirst, bool isLast) {
    final activeColor = cancelled ? AppColors.muted : AppColors.accent;
    final reached = step.reached && !cancelled;
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: 30,
            child: Column(
              children: [
                Container(
                  width: 24,
                  height: 24,
                  decoration: BoxDecoration(
                    color: reached ? activeColor : AppColors.surface,
                    shape: BoxShape.circle,
                    border: Border.all(color: reached ? activeColor : AppColors.line, width: 2),
                  ),
                  child: Icon(
                    reached ? Icons.check_rounded : Icons.circle_outlined,
                    size: reached ? 15 : 8,
                    color: reached ? Colors.white : AppColors.line,
                  ),
                ),
                if (!isLast)
                  Expanded(
                    child: Container(
                      width: 2,
                      margin: const EdgeInsets.symmetric(vertical: 2),
                      color: step.reached && !cancelled ? activeColor.withValues(alpha: 0.5) : AppColors.line,
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: isLast ? 0 : 16, top: 1),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    step.label,
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight: reached ? FontWeight.w800 : FontWeight.w600,
                      color: reached ? AppColors.charcoal : AppColors.muted,
                      height: 1.4,
                    ),
                  ),
                  if (step.at != null && reached) ...[
                    const SizedBox(height: 2),
                    Text(formatDateTime(step.at), style: const TextStyle(fontSize: 11.5, color: AppColors.muted)),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// عنوان قسم داخل نماذج/بطاقات.
class InfoRow extends StatelessWidget {
  const InfoRow({super.key, required this.label, required this.value, this.valueColor, this.bold = false});

  final String label;
  final String value;
  final Color? valueColor;
  final bool bold;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 13, color: AppColors.muted)),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              value,
              textAlign: TextAlign.left,
              style: TextStyle(fontSize: 13.5, fontWeight: bold ? FontWeight.w800 : FontWeight.w600, color: valueColor ?? AppColors.charcoal, height: 1.5),
            ),
          ),
        ],
      ),
    );
  }
}

/// غلاف بطاقة قياسي.
class AppCard extends StatelessWidget {
  const AppCard({super.key, required this.child, this.padding = const EdgeInsets.all(16), this.margin, this.color = AppColors.surface});

  final Widget child;
  final EdgeInsetsGeometry padding;
  final EdgeInsetsGeometry? margin;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: margin,
      padding: padding,
      decoration: cardDecoration(color: color),
      child: child,
    );
  }
}

/// زر رجوع مخصص يتماشى مع اتجاه RTL (سهم لليمين).
class BackArrowButton extends StatelessWidget {
  const BackArrowButton({super.key, this.onTap, this.color = AppColors.charcoal});

  final VoidCallback? onTap;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return IconButton(
      onPressed: onTap ?? () => Navigator.of(context).maybePop(),
      icon: Icon(Icons.arrow_forward_rounded, color: color),
      tooltip: 'رجوع',
    );
  }
}
