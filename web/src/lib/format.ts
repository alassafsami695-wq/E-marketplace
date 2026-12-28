const MONTHS_AR = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

/** تنسيق السعر بالليرة السورية الجديدة مع أرقام لاتينية (ل.س). */
export function formatSyp(value: number | string | null | undefined, withCurrency = true): string {
  const n = Number(value ?? 0);
  const fractionDigits = Math.abs(n % 1) > 0.001 ? 2 : 0;
  const text = n.toLocaleString('en-US', { minimumFractionDigits: fractionDigits, maximumFractionDigits: 2 });
  return withCurrency ? `${text} ل.س` : text;
}

export function formatNumber(value: number | string | null | undefined): string {
  return Number(value ?? 0).toLocaleString('en-US');
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

/** تنسيق التاريخ بصيغة عربية واضحة */
export function formatDate(iso?: string | null, withTime = false): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  let out = `${d.getDate()} ${MONTHS_AR[d.getMonth()]} ${d.getFullYear()}`;
  if (withTime) {
    const h24 = d.getHours();
    const suffix = h24 >= 12 ? 'م' : 'ص';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    out += ` — ${h12}:${pad(d.getMinutes())} ${suffix}`;
  }
  return out;
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.getDate()} ${MONTHS_AR[d.getMonth()]}`;
}

/** خرائط الحالات */
export const ORDER_STATUS: Record<string, { label: string; tone: string; icon: string }> = {
  pending_confirmation: { label: 'قيد التأكيد من الوكالة', tone: 'amber', icon: 'clock' },
  confirmed: { label: 'تم تأكيد التوفر', tone: 'blue', icon: 'check' },
  preparing: { label: 'قيد التجهيز', tone: 'blue', icon: 'box' },
  at_sorting: { label: 'في نقطة الفرز', tone: 'blue', icon: 'sort' },
  shipped: { label: 'تم الشحن', tone: 'accent', icon: 'truck' },
  delivered: { label: 'تم التسليم', tone: 'green', icon: 'home' },
  cancelled: { label: 'ملغي', tone: 'red', icon: 'x' },
};

export const APPROVAL_STATUS: Record<string, { label: string; tone: string }> = {
  pending: { label: 'بانتظار الاعتماد', tone: 'amber' },
  approved: { label: 'معتمد', tone: 'green' },
  rejected: { label: 'مرفوض', tone: 'red' },
};

export const COMMISSION_STATUS: Record<string, { label: string; tone: string }> = {
  pending: { label: 'معلّقة (بانتظار التسليم)', tone: 'amber' },
  confirmed: { label: 'مستحقة — جاهزة للتسوية', tone: 'blue' },
  settled: { label: 'تمت التسوية', tone: 'green' },
  cancelled: { label: 'ملغاة', tone: 'red' },
};

export const RETURN_STATUS: Record<string, { label: string; tone: string }> = {
  requested: { label: 'بانتظار موافقة الوكالة', tone: 'amber' },
  approved: { label: 'تمت الموافقة', tone: 'blue' },
  rejected: { label: 'مرفوض', tone: 'red' },
  received: { label: 'تم استلام القطعة', tone: 'blue' },
  completed: { label: 'مكتمل', tone: 'green' },
  cancelled: { label: 'ملغي', tone: 'red' },
};

export const ITEM_STATUS_TONE: Record<string, string> = {
  pending: 'amber',
  confirmed: 'green',
  rejected: 'red',
  cancelled: 'muted',
};

export const STORE_STATUS: Record<string, { label: string; tone: string }> = {
  active: { label: 'نشطة', tone: 'green' },
  pending: { label: 'قيد التفعيل', tone: 'amber' },
  suspended: { label: 'موقوفة', tone: 'red' },
};

export const PAYMENT_STATUS: Record<string, { label: string; tone: string }> = {
  unpaid: { label: 'غير مدفوع', tone: 'amber' },
  paid: { label: 'مدفوع', tone: 'green' },
  refunded: { label: 'مُسترد', tone: 'blue' },
  failed: { label: 'فشل الدفع', tone: 'red' },
};

export function discountPercent(price: number, compareAt?: number | null): number | null {
  if (!compareAt || compareAt <= price) return null;
  return Math.round(((compareAt - price) / compareAt) * 100);
}

export function firstError(e: unknown, fallback = 'حدث خطأ غير متوقع'): string {
  if (e && typeof e === 'object' && 'message' in e && typeof (e as { message?: unknown }).message === 'string') {
    const m = (e as { message: string }).message;
    if (m) return m;
  }
  return fallback;
}
