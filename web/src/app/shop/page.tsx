import Link from 'next/link';
import type { Metadata } from 'next';
import { buildQuery, serverGet } from '@/lib/server';
import type { Brand, Category, Meta, Product } from '@/lib/types';
import ProductCard from '@/components/ProductCard';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import ApiDown from '@/components/ApiDown';
import { ActiveFilters, FilterPanel, SortSelect } from '@/components/ShopControls';
import { IconSearch } from '@/components/Icons';

type SP = Record<string, string | string[] | undefined>;

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46', 'One Size', 'Free Size'];

function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export const metadata: Metadata = {
  title: 'المتجر — تسوّقي جميع القطع',
  description: 'تصفّحي جميع قطع الأزياء الفاخرة لدى وكالاتنا: فلاتر ذكية حسب الماركة، التصنيف، المقاس، اللون والسعر.',
};

export default async function ShopPage({ searchParams }: { searchParams: SP }) {
  const filterKeys = ['brand', 'category', 'size', 'color', 'min_price', 'max_price', 'q', 'sort', 'page', 'featured', 'in_stock'];
  const query: Record<string, string | undefined> = { per_page: '12' };
  filterKeys.forEach((k) => {
    const v = one(searchParams[k]);
    if (v) query[k] = v;
  });

  const [listRes, allRes, brandsRes, categoriesRes] = await Promise.all([
    serverGet<{ data: Product[]; meta: Meta }>(`/products${buildQuery(query)}`, 30),
    serverGet<{ data: Product[] }>('/products?per_page=48', 120),
    serverGet<{ data: Brand[] }>('/brands', 300),
    serverGet<{ data: Category[] }>('/categories', 300),
  ]);

  const brands = brandsRes?.data || [];
  const categories = categoriesRes?.data || [];

  if (!listRes) {
    return <ApiDown />;
  }

  const products = listRes.data || [];
  const meta = listRes.meta;
  const allProducts = allRes?.data || [];

  // استخراج خيارات الفلاتر من كامل الكتالوج
  const sizeSet = new Set<string>();
  const colorMap = new Map<string, string | null | undefined>();
  allProducts.forEach((p) => {
    (p.variants || []).forEach((v) => {
      if (v.is_available) {
        sizeSet.add(v.size);
        if (!colorMap.has(v.color)) colorMap.set(v.color, v.color_hex);
      }
    });
  });
  const sizes = Array.from(sizeSet).sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a);
    const ib = SIZE_ORDER.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, 'ar');
  });
  const colors = Array.from(colorMap.entries()).map(([name, hex]) => ({ name, hex }));

  const q = one(searchParams.q);
  const page = meta?.current_page || 1;

  return (
    <div className="container">
      <nav className="breadcrumbs" aria-label="مسار التنقل">
        <Link href="/">الرئيسية</Link>
        <span className="sep">/</span>
        <span>المتجر</span>
      </nav>

      <div className="page-head" style={{ paddingTop: 0 }}>
        <h1 className="page-title">{q ? `نتائج البحث عن «${q}»` : 'المتجر'}</h1>
        <p className="page-sub">
          {meta ? `${meta.total} قطعة${q ? ' مطابقة لبحثك' : ' متاحة الآن'} — اختاري ماركتك، مقاسك، ولونك المفضّل` : 'اكتشفي أحدث القطع من وكالاتنا'}
        </p>
      </div>

      <div className="shop-layout section-tight" style={{ paddingTop: 12 }}>
        <aside aria-label="الفلاتر">
          <FilterPanel brands={brands} categories={categories} sizes={sizes} colors={colors} />
        </aside>

        <div>
          <div className="shop-toolbar">
            <span className="small muted">
              {meta ? `عرض ${(page - 1) * meta.per_page + 1}–${Math.min(page * meta.per_page, meta.total)} من ${meta.total}` : ''}
            </span>
            <SortSelect />
          </div>

          <ActiveFilters brands={brands} categories={categories} />

          {products.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={<IconSearch size={28} />}
                title="لا توجد قطع مطابقة"
                text="جرّبي تعديل الفلاتر أو البحث بكلمات أخرى. قد نضيف قطعاً جديدة قريباً."
                action={
                  <Link href="/shop" className="btn btn-primary btn-sm">
                    عرض جميع القطع
                  </Link>
                }
              />
            </div>
          ) : (
            <>
              <div className="product-grid">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
              <Pagination meta={meta} basePath="/shop" params={searchParams} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
