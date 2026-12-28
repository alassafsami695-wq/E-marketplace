/// تنسيق الأرقام والعملة والتواريخ بالعربية (الليرة السورية الجديدة).
String formatNumber(num value, {int decimals = 0}) {
  final negative = value < 0;
  final fixed = value.abs().toStringAsFixed(decimals);
  final parts = fixed.split('.');
  final intPart = parts[0].replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+(?!\d))'), (m) => '${m[1]},');
  return '${negative ? '-' : ''}$intPart${parts.length > 1 ? '.${parts[1]}' : ''}';
}

String formatSyp(num value) {
  final isWhole = value == value.roundToDouble();
  return '${formatNumber(value, decimals: isWhole ? 0 : 2)} ل.س';
}

const List<String> _arabicMonths = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

String formatDate(DateTime? date) {
  if (date == null) return '—';
  return '${date.day} ${_arabicMonths[date.month - 1]} ${date.year}';
}

String formatDateTime(DateTime? date) {
  if (date == null) return '—';
  final h = date.hour % 12 == 0 ? 12 : date.hour % 12;
  final m = date.minute.toString().padLeft(2, '0');
  return '${formatDate(date)} • $h:$m ${date.hour >= 12 ? 'م' : 'ص'}';
}

String discountPercent(double price, double? compareAt) {
  if (compareAt == null || compareAt <= price || compareAt <= 0) return '';
  final pct = ((compareAt - price) / compareAt * 100).round();
  return pct > 0 ? '$pct%' : '';
}

/// لون الحالة (يُستخدم مع الثيم): success / warning / danger / info / neutral
String statusTone(String status) {
  switch (status) {
    case 'pending_confirmation':
    case 'pending':
    case 'requested':
      return 'warning';
    case 'confirmed':
    case 'preparing':
    case 'at_sorting':
      return 'info';
    case 'shipped':
      return 'info';
    case 'delivered':
    case 'approved':
    case 'completed':
    case 'paid':
    case 'confirmed_commission':
      return 'success';
    case 'cancelled':
    case 'rejected':
      return 'danger';
    case 'received':
      return 'accent';
    default:
      return 'neutral';
  }
}
