import Link from 'next/link';
import type { Brand, Category, Meta, Product } from '@/lib/types';
import type { SP } from '@/lib/facets';
import ProductCard from '@/components/ProductCard';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import { ActiveFilters, FilterPanel, SortSelect } from '@/components/ShopControls';
import { IconSearch } from '@/components/Icons';

/** قائمة منتجات مع فلاتر ذكية — تُستخدم في صفحات الماركة والتصنيف */
export default function CatalogListing({
  products,
  meta,
  basePath,
  searchParams,
  brands,
  categories,
  sizes,
  colors,
  hideBrands = false,
  hideCategories = false,
  lockedKeys = [],
  resetHref = '/shop',
}: {
  products: Product[];
  meta?: Meta | null;
  basePath: string;
  searchParams: SP;
  brands: Brand[];
  categories: Category[];
  sizes: string[];
  colors: { name: string; hex?: string | null }[];
  hideBrands?: boolean;
  hideCategories?: boolean;
  lockedKeys?: string[];
  resetHref?: string;
}) {
  const page = meta?.current_page || 1;

  return (
    <div className="shop-layout section-tight" style={{ paddingTop: 8 }}>
      <aside aria-label="الفلاتر">
        <FilterPanel
          brands={hideBrands ? [] : brands}
          categories={hideCategories ? [] : categories}
          sizes={sizes}
          colors={colors}
          hideBrands={hideBrands}
          hideCategories={hideCategories}
        />
      </aside>

      <div>
        <div className="shop-toolbar">
          <span className="small muted">
            {meta && meta.total > 0 ? `عرض ${(page - 1) * meta.per_page + 1}–${Math.min(page * meta.per_page, meta.total)} من ${meta.total}` : ''}
          </span>
          <SortSelect />
        </div>

        <ActiveFilters brands={hideBrands ? [] : brands} categories={hideCategories ? [] : categories} lockedKeys={lockedKeys} />

        {products.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={<IconSearch size={28} />}
              title="لا توجد قطع مطابقة"
              text="جرّبي تعديل الفلاتر أو تصفّحي باقي المتجر."
              action={
                <Link href={resetHref} className="btn btn-primary btn-sm">
                  عرض الكل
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
            <Pagination meta={meta} basePath={basePath} params={searchParams} />
          </>
        )}
      </div>
    </div>
  );
}
