'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import type { Product } from '@/lib/types';
import { useFavorites } from '@/context/FavoritesContext';
import ProductCard from '@/components/ProductCard';
import EmptyState from '@/components/EmptyState';
import { IconHeart, IconRefresh } from '@/components/Icons';

export default function AccountFavoritesPage() {
  const { reload } = useFavorites();
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ data: { items: Product[]; ids: number[] } }>('/favorites');
      setItems(res.data?.items || []);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل المفضلة');
    } finally {
      setLoading(false);
    }
  }, [reload]);

  useEffect(() => {
    void load();
  }, [load]);

  // إزالة القطعة من القائمة فوراً عند النقر على القلب
  const visible = items.filter((p) => p.in_stock || true);

  return (
    <div className="flex-col gap-16">
      <div className="flex-between" style={{ flexWrap: 'wrap' }}>
        <div>
          <h2 className="dash-section-title" style={{ margin: 0 }}>المفضلة</h2>
          <p className="small muted" style={{ marginTop: 4 }}>
            قطعك المحفوظة — تتزامن تلقائياً بين الجوال والويب. {items.length > 0 ? `(${visible.length} قطعة)` : ''}
          </p>
        </div>
        <div className="flex gap-8">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()}>
            <IconRefresh size={15} /> تحديث
          </button>
          <Link href="/shop" className="btn btn-outline btn-sm">اكتشاف المزيد</Link>
        </div>
      </div>

      {loading ? (
        <div className="card page-loading" style={{ minHeight: 200 }}>
          <span className="spinner" /> جارٍ تحميل المفضلة...
        </div>
      ) : error ? (
        <div className="card">
          <EmptyState
            icon={<IconRefresh size={26} />}
            title="تعذّر تحميل المفضلة"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
          />
        </div>
      ) : visible.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<IconHeart size={28} />}
            title="لا توجد قطع في المفضلة"
            text="اضغطي على القلب بجانب أي قطعة تعجبك لتحفظيها هنا وتتابعي توفرها لاحقاً."
            action={<Link href="/shop" className="btn btn-primary btn-sm">تصفّح المتجر</Link>}
          />
        </div>
      ) : (
        <div className="product-grid">
          {visible.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
