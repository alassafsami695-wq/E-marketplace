import Link from 'next/link';

export const metadata = { title: 'المساعدة' };

export default function HelpPage() {
  return (
    <div className="container section" style={{ maxWidth: 900 }}>
      <div className="section-head">
        <div>
          <span className="eyebrow">المساعدة</span>
          <h1 className="section-title">الأسئلة الشائعة وسياسات المتجر</h1>
          <p className="muted">كل ما تحتاج معرفته عن الطلب، الشحن، والاستبدال.</p>
        </div>
      </div>

      <div className="grid" style={{ gap: 16 }}>
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginTop: 0 }}>كيف يتم تأكيد الطلب؟</h3>
          <p className="muted">بعد إنشاء الطلب يبقى بحالة "قيد التأكيد من الوكالة" حتى تؤكد الوكالة توفر المقاس/اللون. لا يتم الخصم النهائي قبل التأكيد.</p>
        </div>
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginTop: 0 }}>الشحن</h3>
          <p className="muted">شحن موحّد داخل دمشق. للطلبات من أكثر من وكالة يتم التجميع في نقطة فرز واحدة لتصلك بشحنة واحدة.</p>
        </div>
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginTop: 0 }}>الاستبدال والإرجاع</h3>
          <p className="muted">يمكن طلب استبدال المقاس خلال 3 أيام من الاستلام بشرط أن تكون القطعة بحالتها الأصلية مع البطاقات. راجع سياسة الاستبدال في صفحة المنتج.</p>
        </div>
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginTop: 0 }}>تتبّع الطلب</h3>
          <p className="muted">يمكنك متابعة حالة الطلب من صفحة <Link href="/track" className="link-more">تتبّع الطلب</Link> باستخدام رقم الطلب ورقم الهاتف.</p>
        </div>
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ marginTop: 0 }}>التواصل</h3>
          <p className="muted">للاستفسار السريع استخدم زر واتساب في صفحة المنتج، أو تواصل معنا عبر بيانات المتجر في التذييل.</p>
        </div>
      </div>
    </div>
  );
}
