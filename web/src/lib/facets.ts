import type { Product } from '@/lib/types';

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46', 'One Size', 'Free Size'];

export type SP = Record<string, string | string[] | undefined>;

export function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/** استخراج خيارات الفلاتر (المقاسات والألوان) من كامل الكتالوج */
export function buildFacets(allProducts: Product[]): { sizes: string[]; colors: { name: string; hex?: string | null }[] } {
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
  return { sizes, colors };
}

const FILTER_KEYS = ['brand', 'category', 'size', 'color', 'min_price', 'max_price', 'q', 'sort', 'page', 'featured', 'in_stock'];

/** بناء استعلام منتجات الكتالوج من معاملات الرابط */
export function buildCatalogQuery(searchParams: SP, overrides: Record<string, string | undefined> = {}): Record<string, string | undefined> {
  const query: Record<string, string | undefined> = { per_page: '12', ...overrides };
  FILTER_KEYS.forEach((k) => {
    if (overrides[k] !== undefined) return;
    const v = one(searchParams[k]);
    if (v) query[k] = v;
  });
  return query;
}
