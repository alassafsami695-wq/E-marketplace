import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { buildQuery, serverGet } from '@/lib/server';
import type { Brand, Category, Meta, Product } from '@/lib/types';
import { buildCatalogQuery, buildFacets, type SP } from '@/lib/facets';
import CatalogListing from '@/components/CatalogListing';
import ApiDown from '@/components/ApiDown';

export const revalidate = 120;

const ARABIC_RE = /[\u0600-\u06FF]/;

interface BrandPageData {
  brand: Brand;
  data: Product[];
  meta: Meta;
}

interface Props {
  params: { slug: string };
  searchParams: SP;
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const res = await serverGet<BrandPageData>(`/brands/${encodeURIComponent(params.slug)}`, 300);
  const brand = res?.brand;
  if (!brand) return { title: 'الماركة' };
  const title = `${brand.name} — تسوّقي منتجات الماركة`;
  const description =
    brand.description ||
    `اكتشفي أحدث قطع ماركة ${brand.name} لدى وكالات وساطة الأزياء: ${brand.products_count ?? 0} قطعة مختارة مع تأكيد التوفر وشحن موحّد.`;
  return {
    title,
    description,
    alternates: { canonical: `/brands/${brand.slug}` },
    openGraph: { title, description, type: 'website' },
  };
}

export default async function BrandPage({ params, searchParams }: Props) {
  const query = buildCatalogQuery(searchParams);
  const [res, allRes, brandsRes, categoriesRes] = await Promise.all([
    serverGet<BrandPageData>(`/brands/${encodeURIComponent(params.slug)}${buildQuery(query)}`, 30),
    serverGet<{ data: Product[] }>('/products?per_page=48', 120),
    serverGet<{ data: Brand[] }>('/brands', 300),
    serverGet<{ data: Category[] }>('/categories', 300),
  ]);

  if (!res && !allRes) return <ApiDown />;
  if (!res?.brand) notFound();

  const brand = res.brand;
  const { sizes, colors } = buildFacets(allRes?.data || []);

  return (
    <div className="container">
      <nav className="breadcrumbs" aria-label="مسار التنقل">
        <Link href="/">الرئيسية</Link>
        <span className="sep">/</span>
        <Link href="/brands">الماركات</Link>
        <span className="sep">/</span>
        <span>{brand.name}</span>
      </nav>

      <section
        className="card card-pad"
        style={{
          background: 'linear-gradient(135deg, #f4efe7 0%, #efe6da 60%, #e9dcd0 100%)',
          border: 'none',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 18,
          flexWrap: 'wrap',
          padding: '34px 34px',
        }}
      >
        <div>
          <span className="eyebrow">الماركة</span>
          <h1 className={`brand-name ${ARABIC_RE.test(brand.name) ? 'ar' : ''}`} style={{ fontSize: 'clamp(30px, 4vw, 46px)', margin: 0 }}>
            {brand.name}
          </h1>
          {brand.description ? (
            <p className="soft" style={{ marginTop: 10, maxWidth: 620, lineHeight: 1.9 }}>{brand.description}</p>
          ) : (
            <p className="soft" style={{ marginTop: 10, maxWidth: 620, lineHeight: 1.9 }}>
              قطع مختارة بعناية من ماركة {brand.name} لدى وكالاتنا الموثوقة.
            </p>
          )}
        </div>
        <div className="flex gap-8 flex-wrap">
          <span className="badge badge-dark" style={{ fontSize: 13, padding: '6px 14px' }}>{brand.products_count ?? res.meta?.total ?? 0} قطعة</span>
          <Link href="/shop" className="btn btn-outline btn-sm">كل المتجر</Link>
        </div>
      </section>

      <CatalogListing
        products={res.data || []}
        meta={res.meta}
        basePath={`/brands/${brand.slug}`}
        searchParams={searchParams}
        brands={brandsRes?.data || []}
        categories={categoriesRes?.data || []}
        sizes={sizes}
        colors={colors}
        hideBrands
        hideCategories
        lockedKeys={['brand']}
        resetHref={`/brands/${brand.slug}`}
      />
    </div>
  );
}
