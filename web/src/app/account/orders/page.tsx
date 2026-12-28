'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { api } from '@/lib/api';
import type { Meta, Order } from '@/lib/types';
import CustomerOrderCard from '@/components/CustomerOrderCard';
import EmptyState from '@/components/EmptyState';
import Pagination from '@/components/Pagination';
import { IconBag, IconRefresh } from '@/components/Icons';

function OrdersInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);

  const [orders, setOrders] = useState<Order[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ data: Order[]; meta: Meta }>(`/orders?page=${page}&per_page=8`);
      setOrders(res.data || []);
      setMeta(res.meta || null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل الطلبات');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  const params: Record<string, string> = {};
  searchParams.forEach((v, k) => {
    params[k] = v;
  });

  return (
    <div className="flex-col gap-16">
      <div className="flex-between" style={{ flexWrap: 'wrap' }}>
        <div>
          <h2 className="dash-section-title" style={{ margin: 0 }}>طلباتي</h2>
          <p className="small muted" style={{ marginTop: 4 }}>تابعي حالة جميع طلباتك، وتتبّعي كل مرحلة خطوة بخطوة.</p>
        </div>
        <div className="flex gap-8">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()}>
            <IconRefresh size={15} /> تحديث
          </button>
          <Link href="/shop" className="btn btn-outline btn-sm">متابعة التسوق</Link>
        </div>
      </div>

      {loading ? (
        <div className="card page-loading" style={{ minHeight: 180 }}>
          <span className="spinner" /> جارٍ تحميل الطلبات...
        </div>
      ) : error ? (
        <div className="card">
          <EmptyState
            icon={<IconRefresh size={26} />}
            title="تعذّر تحميل الطلبات"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
          />
        </div>
      ) : orders.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<IconBag size={28} />}
            title="لا توجد طلبات بعد"
            text="عند إتمام أول طلب ستجدينه هنا مع تتبع مرئي كامل لمراحله."
            action={<Link href="/shop" className="btn btn-primary btn-sm">تصفّح المتجر</Link>}
          />
        </div>
      ) : (
        <>
          {orders.map((o) => (
            <CustomerOrderCard key={o.id} order={o} />
          ))}
          <Pagination meta={meta} basePath="/account/orders" params={params} />
        </>
      )}
    </div>
  );
}

export default function AccountOrdersPage() {
  return (
    <Suspense fallback={<div className="card page-loading" style={{ minHeight: 180 }}><span className="spinner" /> جارٍ التحميل...</div>}>
      <OrdersInner />
    </Suspense>
  );
}
