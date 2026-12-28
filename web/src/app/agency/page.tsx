'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import type { Order, Store } from '@/lib/types';
import { formatDate, formatNumber, formatSyp } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import DashShell from '@/components/DashShell';
import BarChart from '@/components/BarChart';
import { OrderStatusBadge } from '@/components/StatusBadge';
import EmptyState from '@/components/EmptyState';
import {
  IconAlert, IconArrowLeft, IconBag, IconCheck, IconCheckCircle, IconClock, IconCoins, IconHanger, IconRefresh, IconReturn, IconStore,
} from '@/components/Icons';

interface AgencyStats {
  products_total: number;
  products_approved: number;
  products_pending: number;
  products_rejected: number;
  orders_pending_confirmation: number;
  orders_in_progress: number;
  orders_delivered: number;
  orders_cancelled: number;
  sales_total: number;
  items_sold: number;
  commissions_pending: number;
  commissions_available: number;
  commissions_settled: number;
  payouts_total: number;
  returns_pending: number;
}

interface LowStockItem {
  variant_id: number;
  product_id: number;
  product_name: string;
  size: string;
  color: string;
  stock_quantity: number;
  is_available: boolean;
  status_label: string;
}

interface SalesPoint {
  date: string;
  label: string;
  sales: number;
  orders_count: number;
}

interface AgencyDashboardData {
  store: Store;
  stats: AgencyStats;
  recent_orders: Order[];
  low_stock: LowStockItem[];
  sales_series: SalesPoint[];
}

export default function AgencyDashboardPage() {
  const { toast } = useToast();
  const [data, setData] = useState<AgencyDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyVariant, setBusyVariant] = useState<number | null>(null);
  const [stockDraft, setStockDraft] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ data: AgencyDashboardData }>('/agency/dashboard');
      setData(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل لوحة التحكم');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const patchVariant = async (v: LowStockItem, payload: Record<string, unknown>) => {
    setBusyVariant(v.variant_id);
    try {
      const res = await api<{ message?: string }>(`/agency/variants/${v.variant_id}/availability`, {
        method: 'PATCH',
        body: payload,
      });
      toast(res.message || 'تم التحديث');
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر تحديث المتغير', 'error');
    } finally {
      setBusyVariant(null);
    }
  };

  return (
    <DashShell
      role="agency"
      title="لوحة تحكم الوكالة"
      subtitle={data?.store ? `${data.store.name} — نسبة العمولة ${formatNumber(data.store.commission_rate)}%` : 'نظرة سريعة على طلباتك ومنتجاتك ومستحقاتك'}
      actions={
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()} disabled={loading}>
            <IconRefresh size={15} /> تحديث
          </button>
          <Link href="/agency/products/new" className="btn btn-primary btn-sm">
            <IconHanger size={16} /> إضافة منتج
          </Link>
        </>
      }
    >
      {loading && !data ? (
        <div className="card page-loading" style={{ minHeight: 240 }}>
          <span className="spinner" /> جارٍ تحميل لوحة التحكم...
        </div>
      ) : error && !data ? (
        <div className="card">
          <EmptyState
            icon={<IconRefresh size={28} />}
            title="تعذّر تحميل لوحة التحكم"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
          />
        </div>
      ) : data ? (
        <>
          {/* ------------------------------ Action alerts ------------------------------ */}
          {data.stats.orders_pending_confirmation > 0 || data.stats.returns_pending > 0 ? (
            <div className="grid-2">
              {data.stats.orders_pending_confirmation > 0 ? (
                <Link href="/agency/orders?status=pending_confirmation" className="card card-pad" style={{ borderColor: '#efd9ad', background: '#fffaf0', textDecoration: 'none', color: 'inherit' }}>
                  <div className="flex gap-12" style={{ alignItems: 'center' }}>
                    <span className="icon-badge gold"><IconClock size={20} /></span>
                    <div className="grow">
                      <strong style={{ fontSize: 15 }}>{data.stats.orders_pending_confirmation} طلب بانتظار تأكيد التوفر</strong>
                      <div className="small muted">أكّدي توفر القطع أو ارفضي غير المتوفر منها لتحديث حالة الطلب للزبون.</div>
                    </div>
                    <IconArrowLeft size={18} />
                  </div>
                </Link>
              ) : null}
              {data.stats.returns_pending > 0 ? (
                <Link href="/agency/returns?status=requested" className="card card-pad" style={{ borderColor: '#efd9ad', background: '#fffaf0', textDecoration: 'none', color: 'inherit' }}>
                  <div className="flex gap-12" style={{ alignItems: 'center' }}>
                    <span className="icon-badge gold"><IconReturn size={20} /></span>
                    <div className="grow">
                      <strong style={{ fontSize: 15 }}>{data.stats.returns_pending} طلب استبدال/إرجاع بانتظار المراجعة</strong>
                      <div className="small muted">راجعي الطلبات الجديدة ووافقي أو ارفضي مع ذكر السبب.</div>
                    </div>
                    <IconArrowLeft size={18} />
                  </div>
                </Link>
              ) : null}
            </div>
          ) : null}

          {/* ------------------------------ Stats ------------------------------ */}
          <div className="stat-grid">
            <div className={`stat-card ${data.stats.orders_pending_confirmation > 0 ? 'alert-card' : ''}`}>
              <span className="stat-icon"><IconClock size={22} /></span>
              <span className="stat-label">طلبات قيد التأكيد</span>
              <span className="stat-value">{data.stats.orders_pending_confirmation}</span>
              <span className="stat-hint">تحتاج إجراءً منك</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconBag size={22} /></span>
              <span className="stat-label">طلبات قيد التنفيذ</span>
              <span className="stat-value">{data.stats.orders_in_progress}</span>
              <span className="stat-hint">مؤكدة / تجهيز / فرز / شحن</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconCheckCircle size={22} /></span>
              <span className="stat-label">طلبات مُسلّمة</span>
              <span className="stat-value">{data.stats.orders_delivered}</span>
              <span className="stat-hint">{data.stats.items_sold} قطعة مبيعة</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconCoins size={22} /></span>
              <span className="stat-label">مستحقات جاهزة للتسوية</span>
              <span className="stat-value">{formatSyp(data.stats.commissions_available)}</span>
              <span className="stat-hint">معلّقة {formatSyp(data.stats.commissions_pending)} • مسوّاة {formatSyp(data.stats.commissions_settled)}</span>
            </div>
          </div>

          <div className="stat-grid">
            <div className="stat-card featured">
              <span className="stat-icon"><IconCoins size={24} /></span>
              <span className="stat-label">إجمالي المبيعات</span>
              <span className="stat-value">{formatSyp(data.stats.sales_total)}</span>
              <span className="stat-hint">بدون الطلبات الملغاة</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconHanger size={22} /></span>
              <span className="stat-label">المنتجات المنشورة</span>
              <span className="stat-value">{data.stats.products_approved} <small>من {data.stats.products_total}</small></span>
              <span className="stat-hint">{data.stats.products_pending} بانتظار الاعتماد • {data.stats.products_rejected} مرفوض</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconReturn size={22} /></span>
              <span className="stat-label">المرتجعات المعلّقة</span>
              <span className="stat-value">{data.stats.returns_pending}</span>
              <span className="stat-hint">بانتظار موافقتك</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconStore size={22} /></span>
              <span className="stat-label">إجمالي التحويلات المستلمة</span>
              <span className="stat-value">{formatSyp(data.stats.payouts_total)}</span>
              <span className="stat-hint">من تسويات الإدارة</span>
            </div>
          </div>

          {/* ------------------------------ Chart + low stock ------------------------------ */}
          <div className="grid-2-1">
            <div className="card card-pad">
              <div className="flex-between mb-12">
                <h2 className="dash-section-title" style={{ margin: 0 }}>مبيعات آخر 7 أيام</h2>
                <span className="small muted">إجمالي الأسبوع: {formatSyp(data.sales_series.reduce((s, x) => s + x.sales, 0))}</span>
              </div>
              <BarChart
                data={data.sales_series.map((p) => ({ label: p.label, value: p.sales, hint: `${p.orders_count} طلب` }))}
                height={200}
              />
            </div>

            <div className="card" style={{ overflow: 'hidden' }}>
              <div className="card-head">
                <h2 className="card-title"><IconAlert size={17} style={{ display: 'inline', verticalAlign: '-3px', marginInlineEnd: 6, color: 'var(--amber)' }} /> لوحة التحكم السريعة</h2>
                <span className="badge badge-muted">{data.low_stock.length} خيار</span>
              </div>
              <div className="card-body" style={{ paddingTop: 8 }}>
                {data.low_stock.length === 0 ? (
                  <p className="small muted" style={{ lineHeight: 1.9 }}>كل خياراتك متوفرة وبكميات جيدة. يمكنك إدارة التوفر من صفحة المنتجات.</p>
                ) : (
                  <div className="variant-list">
                    {data.low_stock.map((v) => {
                      const busy = busyVariant === v.variant_id;
                      const draft = stockDraft[v.variant_id] ?? String(v.stock_quantity);
                      return (
                        <div key={v.variant_id} className="variant-row" style={{ alignItems: 'center' }}>
                          <div className="grow" style={{ minWidth: 0 }}>
                            <div className="strong small clamp-1">{v.product_name}</div>
                            <div className="xsmall muted">{v.color} • {v.size} — <span style={{ color: v.is_available ? 'var(--amber)' : 'var(--red)', fontWeight: 700 }}>{v.status_label}</span></div>
                          </div>
                          <input
                            type="number"
                            min={0}
                            className="input input-sm"
                            style={{ width: 68, textAlign: 'center' }}
                            value={draft}
                            onChange={(e) => setStockDraft((prev) => ({ ...prev, [v.variant_id]: e.target.value }))}
                            aria-label={`كمية ${v.product_name} ${v.size} ${v.color}`}
                          />
                          <button
                            type="button"
                            className="btn btn-outline btn-xs"
                            disabled={busy || Number(draft) === v.stock_quantity}
                            onClick={() => void patchVariant(v, { stock_quantity: Math.max(0, Number(draft) || 0), is_available: true })}
                            title="حفظ الكمية وإعادة التفعيل"
                          >
                            <IconCheck size={14} />
                          </button>
                          <button
                            type="button"
                            className={`btn btn-xs ${v.is_available ? 'btn-ghost' : 'btn-success'}`}
                            disabled={busy}
                            onClick={() => void patchVariant(v, { is_available: !v.is_available })}
                          >
                            {busy ? <span className="spinner" style={{ width: 12, height: 12 }} /> : v.is_available ? 'إيقاف مؤقت' : 'تفعيل'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ------------------------------ Recent orders ------------------------------ */}
          <div className="card" style={{ overflow: 'hidden' }}>
            <div className="card-head">
              <h2 className="card-title">أحدث الطلبات</h2>
              <Link href="/agency/orders" className="link-more">
                جميع الطلبات
                <IconArrowLeft size={15} />
              </Link>
            </div>
            {data.recent_orders.length === 0 ? (
              <EmptyState
                icon={<IconBag size={26} />}
                title="لا توجد طلبات بعد"
                text="ستظهر هنا أحدث الطلبات التي تشمل منتجاتك فور وصولها."
              />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>رقم الطلب</th>
                      <th>الزبون</th>
                      <th>القطع</th>
                      <th>الإجمالي</th>
                      <th>الحالة</th>
                      <th>التاريخ</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent_orders.map((o) => (
                      <tr key={o.id}>
                        <td><span className="strong" dir="ltr">{o.order_number}</span></td>
                        <td>
                          <div className="cell-main">{o.user?.name || o.shipping?.name}</div>
                          <div className="cell-sub" dir="ltr">{o.user?.phone || o.shipping?.phone}</div>
                        </td>
                        <td>{o.items?.reduce((s, i) => s + i.quantity, 0) || 0} قطعة</td>
                        <td className="nowrap strong">{formatSyp(o.total)}</td>
                        <td><OrderStatusBadge status={o.status} label={o.status_label} /></td>
                        <td className="small muted nowrap">{formatDate(o.placed_at || o.created_at)}</td>
                        <td>
                          <Link href={`/agency/orders/${o.id}`} className="btn btn-outline btn-xs">
                            التفاصيل
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </DashShell>
  );
}
