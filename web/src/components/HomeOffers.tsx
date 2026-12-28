'use client';

import { useMemo, useState } from 'react';
import type { Product } from '@/lib/types';
import ProductCard from '@/components/ProductCard';

type Filter = 'all' | 'offer' | 'new' | 'featured';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'الكل' },
  { key: 'offer', label: 'عروض خاصة' },
  { key: 'new', label: 'وصل حديثاً' },
  { key: 'featured', label: 'مختارات' },
];

export default function HomeOffers({ products, newestIds, featuredIds }: { products: Product[]; newestIds: number[]; featuredIds: number[] }) {
  const [filter, setFilter] = useState<Filter>('all');

  const list = useMemo(() => {
    const filtered = products.filter((p) => {
      if (filter === 'all') return true;
      if (filter === 'offer') return !!(p.compare_at_price && p.compare_at_price > p.price);
      if (filter === 'new') return newestIds.includes(p.id);
      if (filter === 'featured') return featuredIds.includes(p.id);
      return true;
    });
    return filtered.slice(0, 6);
  }, [products, filter, newestIds, featuredIds]);

  return (
    <section id="offers" aria-labelledby="offers-heading" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h2 id="offers-heading" style={{ margin: 0, fontFamily: "'Readex Pro','IBM Plex Sans Arabic',sans-serif", fontSize: 28, lineHeight: 1.3, fontWeight: 700, color: '#1A1C1A' }}>
            الأكثر مبيعاً وعروض اليوم
          </h2>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.8, color: '#574142' }}>
            قطع مختارة من مختلف البائعين مع توصيل سريع وإرجاع مجاني خلال 14 يوماً.
          </p>
        </div>

        <div role="tablist" aria-label="تصفية المنتجات" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f.key)}
                style={{
                  padding: '8px 16px',
                  borderRadius: 999,
                  border: active ? '1px solid #7E0F26' : '1px solid #DEBFC0',
                  background: active ? '#7E0F26' : '#FFFFFF',
                  color: active ? '#FFFFFF' : '#1A1C1A',
                  fontSize: 14,
                  fontWeight: 600,
                  fontFamily: "'IBM Plex Sans Arabic', sans-serif",
                  cursor: 'pointer',
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 24 }} className="kh-products-grid">
        {list.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
      {list.length === 0 && (
        <div style={{ padding: 28, textAlign: 'center', color: '#574142', background: '#F4F3F0', borderRadius: 12, border: '1px solid #DEBFC0' }}>
          لا توجد منتجات في هذا التصنيف حالياً.
        </div>
      )}
    </section>
  );
}
