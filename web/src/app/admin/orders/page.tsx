'use client';

import { Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import type { Meta, Order, Store } from '@/lib/types';
import { ORDER_STATUS, formatDate, formatSyp } from '@/lib/format';
import DashShell from '@/components/DashShell';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/StatusBadge';
import { IconArrowLeft, IconBag, IconLayers, IconRefresh, IconSearch } from '@/components/Icons';

const TABS: { key: string; label: string }[] = [
  { key: '', label: 'الكل' },
  ...Object.entries(ORDER_STATUS).map(([key, v]) => ({ key, label: v.label })),
];

function AdminOrdersInner() {
  const router = useRouter();
  const pathname = usePathname() || '/admin/orders';
  const searchParams = useSearchParams();
  const status = searchParams.get('status') || '';
  const q = searchParams.get('q') || '';
  const storeId = searchParams.get('store_id') || '';
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);

  const [orders, setOrders] = useState<Order[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [qInput, setQInput] = useState(q);
  const [fromInput, setFromInput] = useState(from);
  const [toInput, setToInput] = useState(to);

  useEffect(() => {
    setQInput(q);
    setFromInput(from);
    setToInput(to);
  }, [q, from, to]);

  useEffect(() => {
    api<{ data: Store[] }>('/admin/stores?per_page=50')
      .then((res) => setStores(res.data || []))
      .catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const sp = new URLSearchParams();
      sp.set('page', String(page));
      sp.set('per_page', '12');
      if (status) sp.set('status', status);
      if (q) sp.set('q', q);
      if (storeId) sp.set('store_id', storeId);
      if (from) sp.set('from', from);
      if (to) sp.set('to', to);
      const res = await api<{ data: Order[]; meta: Meta; counts: Record<string, number> }>(`/admin/orders?${sp.toString()}`);
      setOrders(res.data || []);
      setMeta(res.meta || null);
      setCounts(res.counts || {});
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل الطلبات');
    } finally {
      setLoading(false);
    }
  }, [page, status, q, storeId, from, to]);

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

  const submitFilters = (e: FormEvent) => {
    e.preventDefault();
    pushWith({
      q: qInput.trim() || null,
      from: fromInput || null,
      to: toInput || null,
    });
  };

  const clearAll = () => {
    setQInput('');
    setFromInput('');
    setToInput('');
    router.push(pathname);
  };

  const params: Record<string, string> = {};
  searchParams.forEach((v, k) => {
    params[k] = v;
  });

  const hasFilters = Boolean(q || from || to || storeId || status);
  const totalAll = counts.all || 0;

  return (
    <DashShell
      role="admin"
      title="الطلبات"
      subtitle="جميع طلبات المنصة (الطلبات الرئيسية والطلبات المفردة) مع إمكانية إدارة مراحل التنفيذ."
      actions={
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()} disabled={loading}>
          <IconRefresh size={15} /> تحديث
        </button>
      }
    >
      <div className="card" style={{ overflow: 'hidden' }}>
        <nav className="tabs" aria-label="تصفية الطلبات" style={{ paddingTop: 6 }}>
          {TABS.map((t) => (
            <button key={t.key || 'all'} type="button" className={`tab ${status === t.key ? 'is-active' : ''}`} onClick={() => pushWith({ status: t.key || null })}>
              {t.label}
              <span className="tab-count">{t.key === '' ? totalAll : counts[t.key] || 0}</span>
            </button>
          ))}
        </nav>
      </div>

      <form onSubmit={submitFilters} className="card card-pad" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div className="field" style={{ margin: 0, flex: '1 1 240px', maxWidth: 380 }}>
          <label className="label" htmlFor="admin-ord-q">البحث</label>
          <div className="input-group">
            <input id="admin-ord-q" type="search" className="input input-sm" placeholder="رقم الطلب، اسم الزبون أو الجوال..." value={qInput} onChange={(e) => setQInput(e.target.value)} />
            <button type="submit" className="btn btn-dark btn-sm" aria-label="بحث"><IconSearch size={16} /></button>
          </div>
        </div>
        <div className="field" style={{ margin: 0, minWidth: 170 }}>
          <label className="label" htmlFor="admin-ord-store">الوكالة</label>
          <select id="admin-ord-store" className="select select-sm" value={storeId} onChange={(e) => pushWith({ store_id: e.target.value || null })}>
            <option value="">جميع الوكالات</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div className="field" style={{ margin: 0, minWidth: 150 }}>
          <label className="label" htmlFor="admin-ord-from">من تاريخ</label>
          <input id="admin-ord-from" type="date" className="input input-sm" value={fromInput} onChange={(e) => setFromInput(e.target.value)} />
        </div>
        <div className="field" style={{ margin: 0, minWidth: 150 }}>
          <label className="label" htmlFor="admin-ord-to">إلى تاريخ</label>
          <input id="admin-ord-to" type="date" className="input input-sm" value={toInput} onChange={(e) => setToInput(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary btn-sm">تطبيق</button>
        {hasFilters ? (
          <button type="button" className="link-btn small" onClick={clearAll}>مسح جميع الفلاتر</button>
        ) : null}
      </form>

      <div className="card" style={{ overflow: 'hidden' }}>
        {loading && orders.length === 0 ? (
          <div className="page-loading" style={{ minHeight: 200 }}>
            <span className="spinner" /> جارٍ تحميل الطلبات...
          </div>
        ) : error && orders.length === 0 ? (
          <EmptyState
            icon={<IconRefresh size={26} />}
            title="تعذّر تحميل الطلبات"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
          />
        ) : orders.length === 0 ? (
          <EmptyState
            icon={<IconBag size={28} />}
            title="لا توجد طلبات مطابقة"
            text="جرّب تغيير التصفية أو البحث بكلمات أخرى."
            action={<button type="button" className="btn btn-outline btn-sm" onClick={clearAll}>مسح الفلاتر</button>}
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>رقم الطلب</th>
                    <th>الزبون</th>
                    <th>الوكالة / القطع</th>
                    <th>الإجمالي</th>
                    <th>الدفع</th>
                    <th>الحالة</th>
                    <th>التاريخ</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => {
                    const isSplit = Boolean(o.is_split || (o.children && o.children.length > 0));
                    return (
                      <tr key={o.id}>
                        <td>
                          <span className="strong" dir="ltr">{o.order_number}</span>
                          {isSplit ? (
                            <div className="cell-sub" style={{ color: 'var(--accent)' }}>
                              <IconLayers size={12} style={{ display: 'inline', verticalAlign: '-1px', marginInlineEnd: 3 }} />
                              طلب مقسّم — {o.children?.length} طلب فرعي
                            </div>
                          ) : o.parent_id ? (
                            <div className="cell-sub">طلب فرعي</div>
                          ) : null}
                        </td>
                        <td>
                          <div className="cell-main">{o.user?.name || o.shipping?.name}</div>
                          <div className="cell-sub">{o.shipping?.city} • <span dir="ltr">{o.shipping?.phone}</span></div>
                        </td>
                        <td>
                          {isSplit ? (
                            <div className="cell-sub" style={{ marginTop: 0 }}>{(o.children || []).map((c) => c.store?.name).filter(Boolean).join('، ') || '—'}</div>
                          ) : (
                            <>
                              <div className="cell-main">{o.store?.name || '—'}</div>
                              <div className="cell-sub">{o.items?.reduce((s, i) => s + i.quantity, 0) || 0} قطعة</div>
                            </>
                          )}
                        </td>
                        <td className="nowrap">
                          <span className="strong">{formatSyp(o.total)}</span>
                          {o.discount_total > 0 ? <div className="cell-sub">خصم {formatSyp(o.discount_total)}</div> : null}
                        </td>
                        <td className="nowrap">
                          <div className="small">{o.payment_method_label}</div>
                          <div style={{ marginTop: 3 }}><PaymentStatusBadge status={o.payment_status} label={o.payment_status_label} /></div>
                        </td>
                        <td><OrderStatusBadge status={o.status} label={o.status_label} /></td>
                        <td className="small muted nowrap">{formatDate(o.placed_at || o.created_at)}</td>
                        <td>
                          <Link href={`/admin/orders/${o.id}`} className="btn btn-outline btn-xs">
                            التفاصيل <IconArrowLeft size={13} />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div style={{ padding: '4px 16px 16px' }}>
              <Pagination meta={meta} basePath="/admin/orders" params={params} />
            </div>
          </>
        )}
      </div>
    </DashShell>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<div className="container page-loading" style={{ minHeight: '50vh' }}><span className="spinner" /> جارٍ التحميل...</div>}>
      <AdminOrdersInner />
    </Suspense>
  );
}
