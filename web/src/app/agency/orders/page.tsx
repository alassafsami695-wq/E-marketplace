'use client';

import { Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import type { Meta, Order } from '@/lib/types';
import { ORDER_STATUS, formatDate, formatSyp } from '@/lib/format';
import DashShell from '@/components/DashShell';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import { OrderStatusBadge } from '@/components/StatusBadge';
import { IconArrowLeft, IconBag, IconRefresh, IconSearch } from '@/components/Icons';

const TABS: { key: string; label: string }[] = [
  { key: '', label: 'الكل' },
  { key: 'pending_confirmation', label: ORDER_STATUS.pending_confirmation.label },
  { key: 'confirmed', label: ORDER_STATUS.confirmed.label },
  { key: 'preparing', label: ORDER_STATUS.preparing.label },
  { key: 'at_sorting', label: ORDER_STATUS.at_sorting.label },
  { key: 'shipped', label: ORDER_STATUS.shipped.label },
  { key: 'delivered', label: ORDER_STATUS.delivered.label },
  { key: 'cancelled', label: ORDER_STATUS.cancelled.label },
];

function AgencyOrdersInner() {
  const router = useRouter();
  const pathname = usePathname() || '/agency/orders';
  const searchParams = useSearchParams();
  const status = searchParams.get('status') || '';
  const q = searchParams.get('q') || '';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);

  const [orders, setOrders] = useState<Order[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [qInput, setQInput] = useState(q);

  useEffect(() => {
    setQInput(q);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const sp = new URLSearchParams();
      sp.set('page', String(page));
      sp.set('per_page', '10');
      if (status) sp.set('status', status);
      if (q) sp.set('q', q);
      const res = await api<{ data: Order[]; meta: Meta; counts: Record<string, number> }>(`/agency/orders?${sp.toString()}`);
      setOrders(res.data || []);
      setMeta(res.meta || null);
      setCounts(res.counts || {});
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل الطلبات');
    } finally {
      setLoading(false);
    }
  }, [page, status, q]);

  useEffect(() => {
    void load();
  }, [load]);

  const pushWith = (updates: Record<string, string | null>) => {
    const sp = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([k, v]) => {
      if (v === null || v === '') sp.delete(k);
      else sp.set(k, v);
    });
    if (!('page' in updates)) sp.delete('page');
    const qs = sp.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    pushWith({ q: qInput.trim() || null });
  };

  const params: Record<string, string> = {};
  searchParams.forEach((v, k) => {
    params[k] = v;
  });

  const totalAll = Object.values(counts).reduce((s, n) => s + n, 0);

  return (
    <DashShell
      role="agency"
      title="الطلبات"
      subtitle="أكّدي توفر القطع، ارفضي غير المتوفر، وحدّثي مراحل التجهيز."
      actions={
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()} disabled={loading}>
          <IconRefresh size={15} /> تحديث
        </button>
      }
    >
      <div className="card" style={{ overflow: 'hidden' }}>
        <nav className="tabs" aria-label="تصفية الطلبات" style={{ paddingTop: 6 }}>
          {TABS.map((t) => {
            const count = t.key === '' ? totalAll : counts[t.key] || 0;
            return (
              <button
                key={t.key || 'all'}
                type="button"
                className={`tab ${status === t.key ? 'is-active' : ''}`}
                onClick={() => pushWith({ status: t.key || null })}
              >
                {t.label}
                <span className="tab-count">{count}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <form onSubmit={submitSearch} className="card card-pad" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="input-group grow" style={{ minWidth: 240, maxWidth: 480 }}>
          <input
            type="search"
            className="input input-sm"
            placeholder="ابحث برقم الطلب، اسم الزبون أو رقم الجوال..."
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            aria-label="بحث في الطلبات"
          />
          <button type="submit" className="btn btn-dark btn-sm" aria-label="بحث">
            <IconSearch size={16} />
          </button>
        </div>
        {q ? (
          <button type="button" className="link-btn small" onClick={() => { setQInput(''); pushWith({ q: null }); }}>
            مسح البحث
          </button>
        ) : null}
      </form>

      <div className="card" style={{ overflow: 'hidden' }}>
        {loading ? (
          <div className="page-loading" style={{ minHeight: 200 }}>
            <span className="spinner" /> جارٍ تحميل الطلبات...
          </div>
        ) : error ? (
          <EmptyState
            icon={<IconRefresh size={26} />}
            title="تعذّر تحميل الطلبات"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
          />
        ) : orders.length === 0 ? (
          <EmptyState
            icon={<IconBag size={28} />}
            title="لا توجد طلبات في هذا التصنيف"
            text="عند وصول طلب جديد يشمل منتجاتك سيظهر هنا مباشرةً مع تنبيه في الإشعارات."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>رقم الطلب</th>
                    <th>الزبون</th>
                    <th>القطع</th>
                    <th>إجمالي الطلب</th>
                    <th>الحالة</th>
                    <th>التاريخ</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <span className="strong" dir="ltr">{o.order_number}</span>
                        {o.parent_id ? <div className="cell-sub">طلب فرعي من طلب مقسّم</div> : null}
                      </td>
                      <td>
                        <div className="cell-main">{o.user?.name || o.shipping?.name}</div>
                        <div className="cell-sub">{o.shipping?.city} • <span dir="ltr">{o.shipping?.phone}</span></div>
                      </td>
                      <td>{o.items?.reduce((s, i) => s + i.quantity, 0) || 0} قطعة</td>
                      <td className="nowrap">
                        <span className="strong">{formatSyp(o.total)}</span>
                        {o.commission ? (
                          <div className="cell-sub">صافي الوكالة: {formatSyp(o.commission.agency_amount)}</div>
                        ) : null}
                      </td>
                      <td><OrderStatusBadge status={o.status} label={o.status_label} /></td>
                      <td className="small muted nowrap">{formatDate(o.placed_at || o.created_at)}</td>
                      <td>
                        <Link href={`/agency/orders/${o.id}`} className="btn btn-outline btn-xs">
                          {o.status === 'pending_confirmation' ? 'مراجعة وتأكيد' : 'التفاصيل'}
                          <IconArrowLeft size={14} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ padding: '4px 16px 16px' }}>
              <Pagination meta={meta} basePath="/agency/orders" params={params} />
            </div>
          </>
        )}
      </div>
    </DashShell>
  );
}

export default function AgencyOrdersPage() {
  return (
    <Suspense fallback={<div className="container page-loading" style={{ minHeight: '50vh' }}><span className="spinner" /> جارٍ التحميل...</div>}>
      <AgencyOrdersInner />
    </Suspense>
  );
}
