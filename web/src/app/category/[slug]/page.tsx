import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { buildQuery, serverGet } from '@/lib/server';
import type { Brand, Category, Meta, Product } from '@/lib/types';
import { buildCatalogQuery, buildFacets, type SP } from '@/lib/facets';
import CatalogListing from '@/components/CatalogListing';
import ApiDown from '@/components/ApiDown';
import { categoryIcon } from '@/components/Icons';

export const revalidate = 120;

interface CategoryPageData {
  category: Category;
  data: Product[];
  meta: Meta;
}

interface Props {
  params: { slug: string };
  searchParams: SP;
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const res = await serverGet<CategoryPageData>(`/categories/${encodeURIComponent(params.slug)}`, 300);
  const category = res?.category;
  if (!category) return { title: 'التصنيف' };
  const title = `${category.name} — تسوّقي أحدث القطع`;
  const description = `تصفّحي قسم ${category.name} في وساطة الأزياء: ${category.products_count ?? 0} قطعة من أرقى الماركات مع فلاتر ذكية حسب المقاس واللون والسعر.`;
  return {
    title,
    description,
    alternates: { canonical: `/category/${category.slug}` },
    openGraph: { title, description, type: 'website' },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const query = buildCatalogQuery(searchParams);
  const [res, allRes, brandsRes, categoriesRes] = await Promise.all([
    serverGet<CategoryPageData>(`/categories/${encodeURIComponent(params.slug)}${buildQuery(query)}`, 30),
    serverGet<{ data: Product[] }>('/products?per_page=48', 120),
    serverGet<{ data: Brand[] }>('/brands', 300),
    serverGet<{ data: Category[] }>('/categories', 300),
  ]);

  if (!res && !allRes) return <ApiDown />;
  if (!res?.category) notFound();

  const category = res.category;
  const { sizes, colors } = buildFacets(allRes?.data || []);
  const Icon = categoryIcon(category.slug);

  return (
    <div className="container">
      <nav className="breadcrumbs" aria-label="مسار التنقل">
        <Link href="/">الرئيسية</Link>
        <span className="sep">/</span>
        <Link href="/categories">التصنيفات</Link>
        <span className="sep">/</span>
        <span>{category.name}</span>
      </nav>

      <div className="page-head" style={{ paddingTop: 0, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <span className="cat-card-icon" style={{ width: 58, height: 58, flexShrink: 0 }}>
          <Icon size={26} />
        </span>
        <div>
          <span className="eyebrow" style={{ marginBottom: 4 }}>التصنيف</span>
          <h1 className="page-title">{category.name}</h1>
          <p className="page-sub">{category.products_count ?? res.meta?.total ?? 0} قطعة مختارة من مختلف الماركات والوكالات</p>
        </div>
      </div>

      <CatalogListing
        products={res.data || []}
        meta={res.meta}
        basePath={`/category/${category.slug}`}
        searchParams={searchParams}
        brands={brandsRes?.data || []}
        categories={categoriesRes?.data || []}
        sizes={sizes}
        colors={colors}
        hideCategories
        lockedKeys={['category']}
        resetHref={`/category/${category.slug}`}
      />
    </div>
  );
}
