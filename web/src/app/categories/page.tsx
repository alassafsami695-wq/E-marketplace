import Link from 'next/link';
import type { Metadata } from 'next';
import { serverGet } from '@/lib/server';
import type { Category } from '@/lib/types';
import ApiDown from '@/components/ApiDown';
import EmptyState from '@/components/EmptyState';
import { IconArrowLeft, IconGrid, categoryIcon } from '@/components/Icons';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'التصنيفات',
  description: 'تسوّقي حسب التصنيف: فساتين، أحذية، حقائب، عبايات، أطقم وإكسسوارات من أرقى الماركات.',
};

export default async function CategoriesPage() {
  const res = await serverGet<{ data: Category[] }>('/categories', 300);
  if (!res) return <ApiDown />;
  const categories = res.data || [];

  return (
    <div className="container">
      <nav className="breadcrumbs" aria-label="مسار التنقل">
        <Link href="/">الرئيسية</Link>
        <span className="sep">/</span>
        <span>التصنيفات</span>
      </nav>

      <div className="page-head" style={{ paddingTop: 0 }}>
        <span className="eyebrow">تسوّقي بسهولة</span>
        <h1 className="page-title">التصنيفات</h1>
        <p className="page-sub">كل ما تحتاجينه لإطلالة متكاملة، مرتّباً بعناية.</p>
      </div>

      <section className="section-tight">
        {categories.length === 0 ? (
          <div className="card">
            <EmptyState icon={<IconGrid size={28} />} title="لا توجد تصنيفات بعد" text="ستظهر التصنيفات هنا فور إضافتها." />
          </div>
        ) : (
          <div className="cats-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(180px, 45%), 1fr))', gap: 16 }}>
            {categories.map((c) => {
              const Icon = categoryIcon(c.slug);
              if (c.image) {
                return (
                  <Link key={c.id} href={`/category/${c.slug}`} className="cat-card has-img">
                    <img src={c.image} alt={c.name} loading="lazy" />
                    <span className="cat-card-icon"><Icon size={18} /></span>
                    <span className="cat-card-name">{c.name}</span>
                    <span className="cat-card-count">{c.products_count ?? 0} قطعة</span>
                    <span className="cat-card-more">
                      تصفّحي القسم
                      <IconArrowLeft size={14} />
                    </span>
                  </Link>
                );
              }
              return (
                <Link key={c.id} href={`/category/${c.slug}`} className="cat-card" style={{ padding: '30px 16px 24px' }}>
                  <span className="cat-card-icon" style={{ width: 64, height: 64 }}><Icon size={28} /></span>
                  <span className="cat-card-name" style={{ fontSize: 16 }}>{c.name}</span>
                  <span className="cat-card-count">{c.products_count ?? 0} قطعة</span>
                  <span className="link-more" style={{ fontSize: 13 }}>تصفّحي القسم</span>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
