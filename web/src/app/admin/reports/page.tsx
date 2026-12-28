'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { formatNumber, formatSyp } from '@/lib/format';
import DashShell from '@/components/DashShell';
import BarChart from '@/components/BarChart';
import EmptyState from '@/components/EmptyState';
import {
  IconAlert, IconBag, IconChart, IconCoins, IconRefresh, IconTag, IconTruck, IconX,
} from '@/components/Icons';

interface ReportSummary {
  from: string;
  to: string;
  orders_count: number;
  items_count: number;
  gross_sales: number;
  discounts: number;
  net_sales: number;
  shipping: number;
  total_sales: number;
  items_sales: number;
  avg_order_value: number;
  commission_confirmed: number;
  commission_pending: number;
  platform_profit: number;
  agency_due_confirmed: number;
  agency_settled: number;
}

interface DailyPoint {
  date: string;
  label: string;
  sales: number;
  orders_count: number;
}

interface AgencyRow {
  store_id: number;
  name: string;
  orders_count: number;
  sales: number;
  commission: number;
  agency_due: number;
}

interface NamedRow {
  id?: number;
  name: string;
  quantity: number;
  sales: number;
}

interface TopProduct {
  product_name: string;
  brand_name?: string | null;
  product_slug?: string | null;
  quantity: number;
  sales: number;
}

interface ReportData {
  summary: ReportSummary;
  daily: DailyPoint[];
  by_agency: AgencyRow[];
  by_category: NamedRow[];
  by_brand: NamedRow[];
  top_products: TopProduct[];
}

function isoDate(d: Date): string {
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function AdminReportsPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [applied, setApplied] = useState({ from: '', to: '' });
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (range: { from: string; to: string }) => {
    setLoading(true);
    setError('');
    try {
      const sp = new URLSearchParams();
      if (range.from) sp.set('from', range.from);
      if (range.to) sp.set('to', range.to);
      const qs = sp.toString();
      const res = await api<{ data: ReportData }>(`/admin/reports/sales${qs ? `?${qs}` : ''}`);
      setData(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل تقرير المبيعات');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(applied);
  }, [applied, load]);

  const apply = (next: { from: string; to: string }) => {
    setFrom(next.from);
    setTo(next.to);
    setApplied(next);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (from && to && to < from) {
      apply({ from: to, to: from });
      return;
    }
    apply({ from, to });
  };

  const quickRange = (days: number | 'month') => {
    const today = new Date();
    if (days === 'month') {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      apply({ from: isoDate(start), to: isoDate(today) });
    } else {
      const start = new Date(today);
      start.setDate(start.getDate() - (days - 1));
      apply({ from: isoDate(start), to: isoDate(today) });
    }
  };

  const s = data?.summary;
  const chartData = useMemo(() => (data?.daily || []).map((p) => ({ label: p.label, value: p.sales, hint: `${p.orders_count} طلب` })), [data]);
  const totalCatSales = (data?.by_category || []).reduce((a, b) => a + b.sales, 0) || 0;
  const totalBrandSales = (data?.by_brand || []).reduce((a, b) => a + b.sales, 0) || 0;

  return (
    <DashShell
      role="admin"
      title="تقارير المبيعات"
      subtitle="تحليل شامل للمبيعات والطلبات والعمولات حسب الفترة والوكالة والتصنيف والماركة."
      actions={
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load(applied)} disabled={loading}>
          <IconRefresh size={15} /> تحديث
        </button>
      }
    >
      <form onSubmit={submit} className="card card-pad" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div className="field" style={{ margin: 0, minWidth: 160 }}>
          <label className="label" htmlFor="rp-from">من تاريخ</label>
          <input id="rp-from" type="date" className="input input-sm" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="field" style={{ margin: 0, minWidth: 160 }}>
          <label className="label" htmlFor="rp-to">إلى تاريخ</label>
          <input id="rp-to" type="date" className="input input-sm" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>عرض التقرير</button>
        <div className="flex gap-8 flex-wrap" style={{ marginInlineStart: 'auto' }}>
          <button type="button" className="chip" onClick={() => quickRange(7)}>آخر 7 أيام</button>
          <button type="button" className="chip" onClick={() => quickRange(30)}>آخر 30 يوماً</button>
          <button type="button" className="chip" onClick={() => quickRange('month')}>هذا الشهر</button>
        </div>
      </form>

      {loading && !data ? (
        <div className="card page-loading" style={{ minHeight: 240 }}><span className="spinner" /> جارٍ إعداد التقرير...</div>
      ) : error && !data ? (
        <div className="card">
          <EmptyState
            icon={<IconRefresh size={28} />}
            title="تعذّر تحميل التقرير"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load(applied)}>إعادة المحاولة</button>}
          />
        </div>
      ) : data && s ? (
        <>
          <div className="flex-between" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="small muted">
              الفترة: <strong>{s.from}</strong> إلى <strong>{s.to}</strong> (الطلبات غير الملغاة)
            </span>
            {loading ? <span className="small muted"><span className="spinner" style={{ width: 13, height: 13 }} /> جارٍ التحديث...</span> : null}
          </div>

          {/* Primary KPIs */}
          <div className="stat-grid">
            <div className="stat-card featured">
              <span className="stat-icon"><IconCoins size={24} /></span>
              <span className="stat-label">إجمالي المبيعات</span>
              <span className="stat-value">{formatSyp(s.total_sales)}</span>
              <span className="stat-hint">قيمة القطع {formatSyp(s.gross_sales)} − خصومات {formatSyp(s.discounts)} + شحن {formatSyp(s.shipping)}</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconBag size={22} /></span>
              <span className="stat-label">الطلبات والقطع</span>
              <span className="stat-value">{formatNumber(s.orders_count)} <small>طلب</small></span>
              <span className="stat-hint">{formatNumber(s.items_count)} قطعة • متوسط قيمة الطلب {formatSyp(s.avg_order_value)}</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconChart size={22} /></span>
              <span className="stat-label">أرباح المنصة</span>
              <span className="stat-value">{formatSyp(s.platform_profit)}</span>
              <span className="stat-hint">عمولات مؤكدة {formatSyp(s.commission_confirmed)} + شحن {formatSyp(s.shipping)}</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconTruck size={22} /></span>
              <span className="stat-label">مستحقات الوكالات</span>
              <span className="stat-value">{formatSyp(s.agency_due_confirmed)}</span>
              <span className="stat-hint">جاهزة للتسوية • تمت تسويتها {formatSyp(s.agency_settled)} • عمولات معلّقة {formatSyp(s.commission_pending)}</span>
            </div>
          </div>

          <div className="stat-grid cols-5">
            <div className="stat-card"><span className="stat-label">المبيعات قبل الخصم</span><span className="stat-value" style={{ fontSize: 20 }}>{formatSyp(s.gross_sales)}</span></div>
            <div className="stat-card"><span className="stat-label">الخصومات</span><span className="stat-value" style={{ fontSize: 20 }}>{formatSyp(s.discounts)}</span></div>
            <div className="stat-card"><span className="stat-label">صافي المبيعات</span><span className="stat-value" style={{ fontSize: 20 }}>{formatSyp(s.net_sales)}</span></div>
            <div className="stat-card"><span className="stat-label">إيراد الشحن</span><span className="stat-value" style={{ fontSize: 20 }}>{formatSyp(s.shipping)}</span></div>
            <div className="stat-card"><span className="stat-label">مبيعات القطع</span><span className="stat-value" style={{ fontSize: 20 }}>{formatSyp(s.items_sales)}</span></div>
          </div>

          {/* Daily chart */}
          <div className="card card-pad">
            <div className="flex-between mb-12" style={{ flexWrap: 'wrap', gap: 8 }}>
              <h2 className="dash-section-title" style={{ margin: 0 }}>المبيعات اليومية</h2>
              <span className="small muted">{data.daily.length} يوم — الإجمالي {formatSyp(s.total_sales)}</span>
            </div>
            {chartData.length === 0 ? (
              <p className="small muted">لا توجد بيانات للفترة المحددة.</p>
            ) : (
              <BarChart data={chartData} height={230} />
            )}
          </div>

          {/* By agency + category/brand */}
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card" style={{ overflow: 'hidden' }}>
              <div className="card-head">
                <h2 className="card-title">المبيعات حسب الوكالة</h2>
                <span className="small muted">{data.by_agency.length} وكالة</span>
              </div>
              {data.by_agency.length === 0 ? (
                <EmptyState icon={<IconTag size={26} />} title="لا توجد وكالات" />
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr><th>الوكالة</th><th>الطلبات</th><th>المبيعات</th><th>عمولة المنصة</th><th>صافي مستحق الوكالة</th></tr>
                    </thead>
                    <tbody>
                      {data.by_agency.map((a) => (
                        <tr key={a.store_id}>
                          <td>
                            <div className="cell-main">{a.name}</div>
                            <div className="progress-bar" style={{ marginTop: 5, maxWidth: 140 }}>
                              <span style={{ width: `${s.total_sales > 0 ? Math.min(100, Math.round((a.sales / s.total_sales) * 100)) : 0}%` }} />
                            </div>
                          </td>
                          <td>{a.orders_count}</td>
                          <td className="nowrap strong">{formatSyp(a.sales)}</td>
                          <td className="nowrap">{formatSyp(a.commission)}</td>
                          <td className="nowrap">{formatSyp(a.agency_due)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex-col gap-16">
              <div className="card" style={{ overflow: 'hidden' }}>
                <div className="card-head">
                  <h2 className="card-title">المبيعات حسب التصنيف</h2>
                  <span className="small muted">{data.by_category.length} تصنيف</span>
                </div>
                {data.by_category.length === 0 ? (
                  <EmptyState icon={<IconTag size={24} />} title="لا توجد مبيعات في الفترة" />
                ) : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead><tr><th>التصنيف</th><th>الكمية</th><th>المبيعات</th><th>الحصة</th></tr></thead>
                      <tbody>
                        {data.by_category.map((c) => (
                          <tr key={c.id ?? c.name}>
                            <td className="cell-main">{c.name}</td>
                            <td>{c.quantity}</td>
                            <td className="nowrap strong">{formatSyp(c.sales)}</td>
                            <td style={{ minWidth: 110 }}>
                              <div className="progress-bar"><span style={{ width: `${totalCatSales > 0 ? Math.round((c.sales / totalCatSales) * 100) : 0}%` }} /></div>
                              <span className="xsmall muted">{totalCatSales > 0 ? Math.round((c.sales / totalCatSales) * 100) : 0}%</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="card" style={{ overflow: 'hidden' }}>
                <div className="card-head">
                  <h2 className="card-title">المبيعات حسب الماركة</h2>
                  <span className="small muted">{data.by_brand.length} ماركة</span>
                </div>
                {data.by_brand.length === 0 ? (
                  <EmptyState icon={<IconTag size={24} />} title="لا توجد مبيعات في الفترة" />
                ) : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead><tr><th>الماركة</th><th>الكمية</th><th>المبيعات</th><th>الحصة</th></tr></thead>
                      <tbody>
                        {data.by_brand.map((b) => (
                          <tr key={b.name}>
                            <td className="cell-main">{b.name}</td>
                            <td>{b.quantity}</td>
                            <td className="nowrap strong">{formatSyp(b.sales)}</td>
                            <td style={{ minWidth: 110 }}>
                              <div className="progress-bar"><span style={{ width: `${totalBrandSales > 0 ? Math.round((b.sales / totalBrandSales) * 100) : 0}%` }} /></div>
                              <span className="xsmall muted">{totalBrandSales > 0 ? Math.round((b.sales / totalBrandSales) * 100) : 0}%</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Top products */}
          <div className="card" style={{ overflow: 'hidden' }}>
            <div className="card-head">
              <h2 className="card-title">الأصناف الأكثر طلباً (Top 10)</h2>
              <span className="small muted">مرتبة حسب الكمية المبيعة</span>
            </div>
            {data.top_products.length === 0 ? (
              <EmptyState icon={<IconAlert size={26} />} title="لا توجد مبيعات في الفترة المحددة" text="جرّب توسيع نطاق التاريخ." />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr><th>#</th><th>المنتج</th><th>الماركة</th><th>الكمية المبيعة</th><th>إجمالي المبيعات</th><th>متوسط السعر</th></tr>
                  </thead>
                  <tbody>
                    {data.top_products.map((p, i) => (
                      <tr key={`${p.product_name}-${i}`}>
                        <td className="muted">{i + 1}</td>
                        <td>
                          <div className="cell-main">
                            {p.product_slug ? <Link href={`/product/${p.product_slug}`} className="link-more" style={{ fontWeight: 600 }}>{p.product_name}</Link> : p.product_name}
                          </div>
                        </td>
                        <td className="small">{p.brand_name || 'بدون ماركة'}</td>
                        <td><span className="badge badge-accent">{p.quantity} قطعة</span></td>
                        <td className="nowrap strong">{formatSyp(p.sales)}</td>
                        <td className="nowrap">{p.quantity > 0 ? formatSyp(p.sales / p.quantity) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {s.orders_count === 0 ? (
            <div className="alert alert-info">
              <IconX size={17} style={{ flexShrink: 0, marginTop: 3 }} />
              <span>لا توجد طلبات ضمن الفترة المحددة ({s.from} — {s.to}). جرّب اختيار فترة أوسع.</span>
            </div>
          ) : null}
        </>
      ) : null}
    </DashShell>
  );
}
