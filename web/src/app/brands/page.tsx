import Link from 'next/link';
import type { Metadata } from 'next';
import { serverGet } from '@/lib/server';
import type { Brand } from '@/lib/types';
import ApiDown from '@/components/ApiDown';
import EmptyState from '@/components/EmptyState';
import { IconArrowLeft, IconGem } from '@/components/Icons';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'الماركات',
  description: 'تسوّقي حسب الماركة: أبرز الماركات العربية والعالمية المتوفرة لدى وكالات وساطة الأزياء.',
};

const ARABIC_RE = /[\u0600-\u06FF]/;

export default async function BrandsPage() {
  const res = await serverGet<{ data: Brand[] }>('/brands', 300);
  if (!res) return <ApiDown />;
  const brands = res.data || [];

  return (
    <div className="container">
      <nav className="breadcrumbs" aria-label="مسار التنقل">
        <Link href="/">الرئيسية</Link>
        <span className="sep">/</span>
        <span>الماركات</span>
      </nav>

      <div className="page-head" style={{ paddingTop: 0 }}>
        <span className="eyebrow">أسماء تثقين بها</span>
        <h1 className="page-title">الماركات</h1>
        <p className="page-sub">اختاري ماركتك المفضلة واستكشفي أحدث إصداراتها لدى وكالاتنا.</p>
      </div>

      <section className="section-tight">
        {brands.length === 0 ? (
          <div className="card">
            <EmptyState icon={<IconGem size={28} />} title="لا توجد ماركات بعد" text="ستظهر الماركات هنا فور إضافتها." />
          </div>
        ) : (
          <div className="brands-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16 }}>
            {brands.map((b) => (
              <Link key={b.id} href={`/brands/${b.slug}`} className="brand-card" style={{ alignItems: 'flex-start', textAlign: 'start', minHeight: 138, padding: '22px 22px' }}>
                <span className={`brand-name ${ARABIC_RE.test(b.name) ? 'ar' : ''}`}>{b.name}</span>
                <span className="brand-count">{b.products_count ?? 0} قطعة متوفرة</span>
                {b.description ? <span className="small muted clamp-2" style={{ marginTop: 6, lineHeight: 1.7 }}>{b.description}</span> : null}
                <span className="link-more" style={{ marginTop: 'auto', paddingTop: 10, fontSize: 13 }}>
                  تصفّحي الماركة
                  <IconArrowLeft size={15} />
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
