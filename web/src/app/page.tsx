import Link from 'next/link';
import { serverGet } from '@/lib/server';
import type { Brand, Category, Product, Settings } from '@/lib/types';
import ApiDown from '@/components/ApiDown';
import HomeOffers from '@/components/HomeOffers';
import { formatSyp } from '@/lib/format';

export const revalidate = 120;

interface HomeData {
  featured: Product[];
  newest: Product[];
  brands: Brand[];
  categories: Category[];
  settings: Settings;
}

export const metadata = {
  title: 'خَيْط — سوق الأزياء والملابس متعدد البائعين',
  description:
    'تسوّق تشكيلات حصرية من عشرات المصممين والعلامات المحلية في مكان واحد. شحن موحّد، عروض يومية، وتجربة تسوق سهلة من خَيْط.',
};

function MSIcon({ name, style, className = '' }: { name: string; style?: React.CSSProperties; className?: string }) {
  return <span className={`material-symbols-outlined ${className}`.trim()} style={style} aria-hidden="true">{name}</span>;
}

export default async function HomePage() {
  const res = await serverGet<{ data: HomeData }>('/home', 120);
  const data = res?.data;

  if (!data) {
    return <ApiDown />;
  }

  const { featured, newest, brands, categories } = data;
  const heroA = featured[0] || newest[0];
  const heroB = featured[1] || newest[1] || featured[0];
  const pool = [...featured, ...newest].filter(Boolean);
  const seen = new Set<number>();
  const unique = pool.filter((p) => {
    if (seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });

  const sellers = brands.slice(0, 4);

  return (
    <div style={{ maxWidth: 1280, width: '100%', margin: '0 auto', padding: '32px 24px 48px', display: 'flex', flexDirection: 'column', gap: 48 }}>
      {/* Hero */}
      <section aria-label="الحملات الموسمية والعروض" className="kh-hero" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: 24, alignItems: 'stretch' }}>
        <article style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#EFEEEB', border: '1px solid #DEBFC0', minHeight: 400, display: 'flex', alignItems: 'flex-end' }}>
          {heroA?.images?.[0] ? (
            <img src={heroA.images[0]} alt={heroA.name} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : null}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to left, rgba(47,49,47,0.92) 0%, rgba(47,49,47,0.72) 38%, rgba(47,49,47,0.15) 100%)' }} />
          <div style={{ position: 'relative', zIndex: 1, padding: 32, maxWidth: 560, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 16 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', padding: '6px 12px', borderRadius: 999, background: '#885200', color: '#FFFFFF', fontSize: 12, fontWeight: 600 }}>
              خصومات الموسم حتى 40%
            </span>
            <h1 style={{ margin: 0, fontFamily: "'Readex Pro','IBM Plex Sans Arabic',sans-serif", fontSize: 'clamp(28px, 4vw, 46px)', lineHeight: 1.25, fontWeight: 700, color: '#F2F1EE' }}>
              إطلالات الموسم من أرقى البوتيكات المستقلة
            </h1>
            <p style={{ margin: 0, fontSize: 16, lineHeight: 1.9, color: '#F2F1EE', maxWidth: 460 }}>
              تسوّق تشكيلات حصرية من الكتان والحرير والقطن الطبيعي مباشرة من عشرات المصممين والعلامات المحلية.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, paddingTop: 4 }}>
              <Link href="/shop" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '12px 24px', borderRadius: 8, background: '#7E0F26', color: '#FFFFFF', textDecoration: 'none', fontSize: 15, fontWeight: 600 }}>
                <span>تسوق العروض الآن</span>
                <MSIcon name="arrow_back" style={{ fontSize: 20 }} />
              </Link>
              <Link href="/brands" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '12px 24px', borderRadius: 8, background: 'rgba(255,255,255,0.12)', color: '#FFFFFF', textDecoration: 'none', fontSize: 15, fontWeight: 600, border: '1px solid rgba(255,255,255,0.25)' }}>
                تصفح البائعين
              </Link>
            </div>
          </div>
        </article>

        <article style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#EFEEEB', border: '1px solid #DEBFC0', minHeight: 400, display: 'flex', alignItems: 'flex-end' }}>
          {heroB?.images?.[0] ? (
            <img src={heroB.images[0]} alt={heroB.name} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : null}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(47,49,47,0.9) 0%, rgba(47,49,47,0.35) 55%, rgba(47,49,47,0.1) 100%)' }} />
          <div style={{ position: 'relative', zIndex: 1, padding: 24, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', padding: '6px 12px', borderRadius: 999, background: '#006248', color: '#FFFFFF', fontSize: 12, fontWeight: 600 }}>
              وصل حديثاً • تشكيلة جديدة
            </span>
            <h2 style={{ margin: 0, fontFamily: "'Readex Pro','IBM Plex Sans Arabic',sans-serif", fontSize: 28, lineHeight: 1.3, fontWeight: 700, color: '#F2F1EE' }}>
              إصدارات الأزياء المعاصرة
            </h2>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.8, color: 'rgba(242,241,238,0.92)' }}>
              قصات مريحة وخامات عملية بتوقيع متاجر مختارة.
            </p>
            <Link href={heroB ? `/product/${heroB.slug}` : '/shop?sort=newest'} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 16px', borderRadius: 8, background: '#FFFFFF', color: '#1A1C1A', textDecoration: 'none', fontSize: 14, fontWeight: 600, marginTop: 4 }}>
              <span>استكشف الإصدارات</span>
            </Link>
          </div>
        </article>
      </section>

      {/* Sellers / Brands */}
      <section id="sellers" aria-labelledby="sellers-heading" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <h2 id="sellers-heading" style={{ margin: 0, fontFamily: "'Readex Pro','IBM Plex Sans Arabic',sans-serif", fontSize: 28, lineHeight: 1.3, fontWeight: 700, color: '#1A1C1A' }}>
              أبرز البائعين والماركات الموثقة
            </h2>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.8, color: '#574142' }}>
              متاجر مستقلة مختارة بعناية وفق تقييمات المشترين وجودة الخامات.
            </p>
          </div>
          <Link href="/brands" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 600, color: '#7E0F26', textDecoration: 'none' }}>
            <span>عرض كل المتاجر</span>
            <MSIcon name="chevron_left" style={{ fontSize: 20 }} />
          </Link>
        </div>

        <div className="kh-sellers-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 16 }}>
          {(sellers.length > 0 ? sellers : [
            { id: -1, name: 'بوتيك نَسَج', slug: 'nasaj', products_count: 142, city: 'دمشق' },
            { id: -2, name: 'دار أَصَالَة', slug: 'asala', products_count: 96, city: 'حلب' },
            { id: -3, name: 'استوديو مَدَى', slug: 'mada', products_count: 118, city: 'اللاذقية' },
            { id: -4, name: 'متجر وَتَر', slug: 'watar', products_count: 84, city: 'حمص' },
          ] as any[]).map((s: any, idx: number) => {
            const initial = (s.name || 'خ').trim().charAt(0);
            const rating = [4.9, 4.8, 4.9, 4.7][idx % 4];
            const count = [310, 245, 189, 154][idx % 4];
            const href = s.id > 0 ? `/brands/${s.slug}` : '/brands';
            return (
              <Link key={s.id ?? s.slug} href={href} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16, padding: 16, borderRadius: 8, background: '#FFFFFF', border: '1px solid #DEBFC0', textDecoration: 'none', minHeight: 132 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span style={{ width: 44, height: 44, borderRadius: 999, background: idx % 2 === 0 ? '#FBDBDB' : '#EFEEEB', color: '#574142', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Readex Pro','IBM Plex Sans Arabic',sans-serif", fontSize: 18, fontWeight: 700, flexShrink: 0 }}>
                      {initial}
                    </span>
                    <div>
                      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#1A1C1A' }}>{s.name}</h3>
                      <p style={{ margin: '4px 0 0', fontSize: 12, color: '#574142' }}>{s.city || 'سوريا'} • {s.products_count ?? 0} قطعة</p>
                    </div>
                  </div>
                  <MSIcon name="verified" style={{ fontSize: 22, color: '#006248' }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, borderTop: '1px solid #DEBFC0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <MSIcon name="star" style={{ fontSize: 18, color: '#D4892A', fontVariationSettings: "'FILL' 1" }} />
                    <span style={{ fontSize: 14, fontWeight: 600, color: '#1A1C1A' }}>{rating}</span>
                    <span style={{ fontSize: 12, color: '#574142' }}>({count})</span>
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#7E0F26' }}>تصفح المتجر</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Products / Offers */}
      <HomeOffers products={unique.slice(0, 12)} newestIds={newest.map((p) => p.id)} featuredIds={featured.map((p) => p.id)} />

      {/* Seller CTA */}
      <section aria-label="انضم كبائع" style={{ borderRadius: 12, background: '#F4F3F0', border: '1px solid #DEBFC0', padding: 32, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 24 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 720 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#7E0F26' }}>لبائعي الملابس والعلامات المستقلة</span>
          <h2 style={{ margin: 0, fontFamily: "'Readex Pro','IBM Plex Sans Arabic',sans-serif", fontSize: 30, lineHeight: 1.35, fontWeight: 700, color: '#1A1C1A' }}>
            افتح متجرك على خَيْط ووصل لآلاف المتسوقين يومياً
          </h2>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.9, color: '#574142' }}>
            نوفر لك لوحة تحكم متكاملة لإدارة المخزون، الشحن الموحّد، وتحصيل المدفوعات بأمان.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <Link href="/register" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '12px 24px', borderRadius: 8, background: '#7E0F26', color: '#FFFFFF', textDecoration: 'none', fontSize: 15, fontWeight: 600 }}>
            سجل متجرك الآن
          </Link>
        </div>
      </section>
    </div>
  );
}
