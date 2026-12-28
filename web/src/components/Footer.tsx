import Link from 'next/link';

function MSIcon({ name, style }: { name: string; style?: React.CSSProperties }) {
  return <span className="material-symbols-outlined" style={style} aria-hidden="true">{name}</span>;
}

export default function Footer() {
  return (
    <footer style={{ background: '#FFFFFF', borderTop: '1px solid #DEBFC0', marginTop: 'auto' }}>
      <div className="container kh-footer-grid" style={{ paddingTop: 40, paddingBottom: 40, display: 'grid', gap: 32 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 34, height: 34, borderRadius: 8, background: '#7E0F26', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
              <MSIcon name="checkroom" style={{ fontSize: 20 }} />
            </span>
            <span style={{ fontFamily: "'Readex Pro','IBM Plex Sans Arabic',sans-serif", fontSize: 20, fontWeight: 700, color: '#1A1C1A' }}>خَيْط</span>
          </div>
          <p style={{ fontSize: 14, lineHeight: 1.9, color: '#574142', margin: 0, maxWidth: 280 }}>
            سوق إلكتروني متعدد البائعين يجمع أبرز المتاجر والمصممين لتقديم ملابس عالية الجودة بتجربة تسوق موحدة.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ fontSize: 16, fontWeight: 600, color: '#1A1C1A', margin: 0 }}>أقسام التسوق</h3>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, color: '#574142' }}>
            <li><Link href="/shop?category=dresses" style={{ color: 'inherit', textDecoration: 'none' }}>ملابس نسائية</Link></li>
            <li><Link href="/shop" style={{ color: 'inherit', textDecoration: 'none' }}>ملابس رجالية</Link></li>
            <li><Link href="/categories" style={{ color: 'inherit', textDecoration: 'none' }}>كل التصنيفات</Link></li>
            <li><Link href="/shop?sort=newest" style={{ color: 'inherit', textDecoration: 'none' }}>عروض وتخفيضات</Link></li>
          </ul>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ fontSize: 16, fontWeight: 600, color: '#1A1C1A', margin: 0 }}>خدمة العملاء</h3>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, color: '#574142' }}>
            <li><Link href="/track" style={{ color: 'inherit', textDecoration: 'none' }}>تتبع الطلب</Link></li>
            <li><Link href="/account/returns" style={{ color: 'inherit', textDecoration: 'none' }}>سياسة الاستبدال والإرجاع</Link></li>
            <li><Link href="/help" style={{ color: 'inherit', textDecoration: 'none' }}>المساعدة ودليل المقاسات</Link></li>
            <li><Link href="/account" style={{ color: 'inherit', textDecoration: 'none' }}>حسابي</Link></li>
          </ul>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ fontSize: 16, fontWeight: 600, color: '#1A1C1A', margin: 0 }}>للبائعين</h3>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, color: '#574142' }}>
            <li><Link href="/register" style={{ color: 'inherit', textDecoration: 'none' }}>افتح متجراً في خَيْط</Link></li>
            <li><Link href="/login" style={{ color: 'inherit', textDecoration: 'none' }}>بوابة إدارة المتاجر</Link></li>
            <li><Link href="/brands" style={{ color: 'inherit', textDecoration: 'none' }}>تصفح البائعين والماركات</Link></li>
          </ul>
        </div>
      </div>

      <div style={{ borderTop: '1px solid #DEBFC0', padding: '14px 20px' }}>
        <div className="container" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: 12, color: '#574142' }}>
          <span>© {new Date().getFullYear()} منصة خَيْط للتجارة الإلكترونية. جميع الحقوق محفوظة.</span>
          <span>الأسعار شاملة ضريبة القيمة المضافة</span>
        </div>
      </div>
    </footer>
  );
}
