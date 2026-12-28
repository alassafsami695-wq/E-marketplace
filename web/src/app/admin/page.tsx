'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import type { Order, Product } from '@/lib/types';
import { ORDER_STATUS, formatDate, formatNumber, formatSyp } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import DashShell from '@/components/DashShell';
import BarChart from '@/components/BarChart';
import EmptyState from '@/components/EmptyState';
import { OrderStatusBadge } from '@/components/StatusBadge';
import {
  IconAlert, IconArrowLeft, IconBag, IconChart, IconCheckCircle, IconClock, IconCoins, IconHanger, IconRefresh, IconReturn, IconShield, IconStar, IconStore, IconTag, IconUser,
} from '@/components/Icons';

interface Cards {
  total_sales: number;
  month_sales: number;
  today_sales: number;
  orders_count: number;
  orders_today: number;
  orders_pending_confirmation: number;
  orders_in_progress: number;
  customers_count: number;
  agencies_count: number;
  agencies_active: number;
  products_active: number;
  products_pending: number;
  returns_open: number;
  commission_confirmed: number;
  commission_pending: number;
  shipping_revenue: number;
  platform_profit: number;
  agencies_payable: number;
  agencies_paid: number;
  low_stock_variants: number;
}

interface StatusCount {
  status: string;
  label: string;
  count: number;
}

interface SalesPoint {
  date: string;
  label: string;
  sales: number;
  orders_count: number;
}

interface TopProduct {
  product_name: string;
  brand_name?: string | null;
  product_slug?: string | null;
  quantity: number;
  sales: number;
}

interface TopAgency {
  id: number;
  name: string;
  commission_rate: number;
  orders_count: number;
  sales: number;
  commission: number;
}

interface AdminDashboardData {
  cards: Cards;
  orders_by_status: StatusCount[];
  sales_series: SalesPoint[];
  top_products: TopProduct[];
  top_agencies: TopAgency[];
  recent_orders: Order[];
  pending_products: Product[];
}

export default function AdminDashboardPage() {
  const { toast } = useToast();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [approving, setApproving] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ data: AdminDashboardData }>('/admin/dashboard');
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

  const approve = async (p: Product) => {
    setApproving(p.id);
    try {
      const res = await api<{ message?: string }>(`/admin/products/${p.id}/approval`, {
        method: 'PATCH',
        body: { approval_status: 'approved' },
      });
      toast(res.message || 'تم اعتماد المنتج');
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر اعتماد المنتج', 'error');
    } finally {
      setApproving(null);
    }
  };

  const cards = data?.cards;
  const totalStatus = data?.orders_by_status.reduce((s, x) => s + x.count, 0) || 0;

  return (
    <DashShell
      role="admin"
      title="لوحة تحكم الإدارة"
      subtitle="نظرة شاملة على المبيعات والطلبات والوكالات والعمولات."
      actions={
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()} disabled={loading}>
            <IconRefresh size={15} /> تحديث
          </button>
          <Link href="/admin/reports" className="btn btn-outline btn-sm">
            <IconChart size={15} /> التقارير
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
      ) : data && cards ? (
        <>
          {/* Alerts */}
          {cards.products_pending > 0 || cards.orders_pending_confirmation > 0 || cards.returns_open > 0 ? (
            <div className="grid-2">
              {cards.products_pending > 0 ? (
                <Link href="/admin/products?approval_status=pending" className="card card-pad" style={{ borderColor: '#efd9ad', background: '#fffaf0', textDecoration: 'none', color: 'inherit' }}>
                  <div className="flex gap-12" style={{ alignItems: 'center' }}>
                    <span className="icon-badge gold"><IconHanger size={20} /></span>
                    <div className="grow">
                      <strong style={{ fontSize: 15 }}>{cards.products_pending} منتج بانتظار الاعتماد</strong>
                      <div className="small muted">راجع المنتجات الجديدة من الوكالات واعتمدها أو ارفضها مع ذكر السبب.</div>
                    </div>
                    <IconArrowLeft size={18} />
                  </div>
                </Link>
              ) : null}
              <div className="grid-2" style={{ gap: 16 }}>
                {cards.orders_pending_confirmation > 0 ? (
                  <Link href="/admin/orders?status=pending_confirmation" className="card card-pad" style={{ borderColor: '#efd9ad', background: '#fffaf0', textDecoration: 'none', color: 'inherit' }}>
                    <div className="flex gap-12" style={{ alignItems: 'center' }}>
                      <span className="icon-badge gold"><IconClock size={20} /></span>
                      <div className="grow">
                        <strong style={{ fontSize: 15 }}>{cards.orders_pending_confirmation} طلب قيد التأكيد</strong>
                        <div className="small muted">بانتظار تأكيد الوكالة</div>
                      </div>
                    </div>
                  </Link>
                ) : null}
                {cards.returns_open > 0 ? (
                  <Link href="/admin/returns" className="card card-pad" style={{ borderColor: '#efd9ad', background: '#fffaf0', textDecoration: 'none', color: 'inherit' }}>
                    <div className="flex gap-12" style={{ alignItems: 'center' }}>
                      <span className="icon-badge gold"><IconReturn size={20} /></span>
                      <div className="grow">
                        <strong style={{ fontSize: 15 }}>{cards.returns_open} طلب استبدال/إرجاع مفتوح</strong>
                        <div className="small muted">قيد المعالجة لدى الوكالات</div>
                      </div>
                    </div>
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Main stats */}
          <div className="stat-grid">
            <div className="stat-card featured">
              <span className="stat-icon"><IconCoins size={24} /></span>
              <span className="stat-label">إجمالي المبيعات</span>
              <span className="stat-value">{formatSyp(cards.total_sales)}</span>
              <span className="stat-hint">هذا الشهر {formatSyp(cards.month_sales)} • اليوم {formatSyp(cards.today_sales)}</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconStar size={22} /></span>
              <span className="stat-label">أرباح المنصة</span>
              <span className="stat-value">{formatSyp(cards.platform_profit)}</span>
              <span className="stat-hint">عمولات مؤكدة {formatSyp(cards.commission_confirmed)} + شحن {formatSyp(cards.shipping_revenue)}</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconBag size={22} /></span>
              <span className="stat-label">الطلبات</span>
              <span className="stat-value">{formatNumber(cards.orders_count)}</span>
              <span className="stat-hint">اليوم {cards.orders_today} طلب • قيد التنفيذ {cards.orders_in_progress}</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconUser size={22} /></span>
              <span className="stat-label">الزبائن</span>
              <span className="stat-value">{formatNumber(cards.customers_count)}</span>
              <span className="stat-hint">{cards.agencies_active} وكالة نشطة من {cards.agencies_count}</span>
            </div>
          </div>

          <div className="stat-grid cols-5">
            <div className="stat-card">
              <span className="stat-icon"><IconClock size={20} /></span>
              <span className="stat-label">قيد التأكيد</span>
              <span className="stat-value">{cards.orders_pending_confirmation}</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconHanger size={20} /></span>
              <span className="stat-label">منتجات نشطة</span>
              <span className="stat-value">{cards.products_active}</span>
              <span className="stat-hint">{cards.products_pending} بانتظار الاعتماد</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconCoins size={20} /></span>
              <span className="stat-label">عمولات معلّقة</span>
              <span className="stat-value">{formatSyp(cards.commission_pending)}</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconStore size={20} /></span>
              <span className="stat-label">مستحقات الوكالات</span>
              <span className="stat-value">{formatSyp(cards.agencies_payable)}</span>
              <span className="stat-hint">تم صرف {formatSyp(cards.agencies_paid)}</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconAlert size={20} /></span>
              <span className="stat-label">خيارات منخفضة المخزون</span>
              <span className="stat-value">{cards.low_stock_variants}</span>
              <span className="stat-hint">في المنتجات المنشورة</span>
            </div>
          </div>

          {/* Chart + status breakdown */}
          <div className="grid-2-1">
            <div className="card card-pad">
              <div className="flex-between mb-12">
                <h2 className="dash-section-title" style={{ margin: 0 }}>مبيعات آخر 14 يوماً</h2>
                <span className="small muted">الإجمالي: {formatSyp(data.sales_series.reduce((s, x) => s + x.sales, 0))}</span>
              </div>
              <BarChart
                data={data.sales_series.map((p) => ({ label: p.label, value: p.sales, hint: `${p.orders_count} طلب` }))}
                height={210}
              />
            </div>

            <div className="card" style={{ overflow: 'hidden' }}>
              <div className="card-head">
                <h2 className="card-title">الطلبات حسب الحالة</h2>
                <span className="badge badge-muted">{totalStatus} طلب</span>
              </div>
              <div className="card-body" style={{ paddingTop: 10 }}>
                <div className="flex-col gap-8">
                  {data.orders_by_status.map((s) => {
                    const pct = totalStatus > 0 ? Math.round((s.count / totalStatus) * 100) : 0;
                    return (
                      <Link
                        key={s.status}
                        href={`/admin/orders?status=${s.status}`}
                        style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}
                      >
                        <div className="flex-between xsmall" style={{ marginBottom: 3 }}>
                          <span className="strong">{s.label}</span>
                          <span className="muted">{s.count} ({pct}%)</span>
                        </div>
                        <div className="progress-bar">
                          <span style={{ width: `${pct}%`, background: s.status === 'cancelled' ? 'var(--red)' : s.status === 'delivered' ? 'var(--green)' : s.status === 'pending_confirmation' ? 'var(--amber)' : 'var(--accent)' }} />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Recent orders */}
          <div className="card" style={{ overflow: 'hidden' }}>
            <div className="card-head">
              <h2 className="card-title">أحدث الطلبات</h2>
              <Link href="/admin/orders" className="link-more">جميع الطلبات <IconArrowLeft size={15} /></Link>
            </div>
            {data.recent_orders.length === 0 ? (
              <EmptyState icon={<IconBag size={26} />} title="لا توجد طلبات بعد" text="ستظهر هنا أحدث الطلبات فور إنشائها." />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>رقم الطلب</th>
                      <th>الزبون</th>
                      <th>الوكالة / القطع</th>
                      <th>الإجمالي</th>
                      <th>الحالة</th>
                      <th>التاريخ</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent_orders.map((o) => {
                      const isSplit = Boolean(o.is_split || (o.children && o.children.length > 0));
                      return (
                        <tr key={o.id}>
                          <td>
                            <span className="strong" dir="ltr">{o.order_number}</span>
                            {isSplit ? <div className="cell-sub">طلب مقسّم — {o.children?.length} وكالة</div> : null}
                          </td>
                          <td>
                            <div className="cell-main">{o.user?.name || o.shipping?.name}</div>
                            <div className="cell-sub" dir="ltr">{o.shipping?.phone}</div>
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
                          <td className="nowrap strong">{formatSyp(o.total)}</td>
                          <td><OrderStatusBadge status={o.status} label={o.status_label} /></td>
                          <td className="small muted nowrap">{formatDate(o.placed_at || o.created_at)}</td>
                          <td>
                            <Link href={`/admin/orders/${o.id}`} className="btn btn-outline btn-xs">التفاصيل</Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Top products + agencies */}
          <div className="grid-2">
            <div className="card" style={{ overflow: 'hidden' }}>
              <div className="card-head">
                <h2 className="card-title"><IconTag size={17} style={{ display: 'inline', verticalAlign: '-3px', marginInlineEnd: 6 }} /> الأصناف الأكثر طلباً</h2>
                <Link href="/admin/reports" className="link-more">التقرير الكامل <IconArrowLeft size={14} /></Link>
              </div>
              {data.top_products.length === 0 ? (
                <EmptyState icon={<IconTag size={26} />} title="لا توجد بيانات كافية" text="ستظهر الأصناف الأكثر طلباً بعد ورود الطلبات." />
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>المنتج</th>
                        <th>الكمية</th>
                        <th>المبيعات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.top_products.map((p, i) => (
                        <tr key={`${p.product_name}-${i}`}>
                          <td className="muted">{i + 1}</td>
                          <td>
                            <div className="cell-main">
                              {p.product_slug ? <Link href={`/product/${p.product_slug}`} className="link-more" style={{ fontWeight: 600 }}>{p.product_name}</Link> : p.product_name}
                            </div>
                            <div className="cell-sub">{p.brand_name || 'بدون ماركة'}</div>
                          </td>
                          <td><span className="badge badge-muted">{p.quantity} قطعة</span></td>
                          <td className="nowrap strong">{formatSyp(p.sales)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card" style={{ overflow: 'hidden' }}>
              <div className="card-head">
                <h2 className="card-title"><IconStore size={17} style={{ display: 'inline', verticalAlign: '-3px', marginInlineEnd: 6 }} /> أفضل الوكالات</h2>
                <Link href="/admin/agencies" className="link-more">جميع الوكالات <IconArrowLeft size={14} /></Link>
              </div>
              {data.top_agencies.length === 0 ? (
                <EmptyState icon={<IconStore size={26} />} title="لا توجد وكالات" text="أضف وكالات لتظهر هنا." />
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>الوكالة</th>
                        <th>الطلبات</th>
                        <th>المبيعات</th>
                        <th>عمولة المنصة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.top_agencies.map((a) => (
                        <tr key={a.id}>
                          <td>
                            <div className="cell-main">{a.name}</div>
                            <div className="cell-sub">نسبة العمولة {formatNumber(a.commission_rate)}%</div>
                          </td>
                          <td>{a.orders_count}</td>
                          <td className="nowrap strong">{formatSyp(a.sales)}</td>
                          <td className="nowrap">{formatSyp(a.commission)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Pending products */}
          <div className="card" style={{ overflow: 'hidden' }}>
            <div className="card-head">
              <h2 className="card-title"><IconShield size={17} style={{ display: 'inline', verticalAlign: '-3px', marginInlineEnd: 6 }} /> منتجات بانتظار الاعتماد</h2>
              <Link href="/admin/products?approval_status=pending" className="link-more">إدارة الاعتماد <IconArrowLeft size={14} /></Link>
            </div>
            {data.pending_products.length === 0 ? (
              <EmptyState icon={<IconCheckCircle size={26} />} title="لا توجد منتجات معلّقة" text="جميع المنتجات المقدَّمة من الوكالات تمت مراجعتها." />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>المنتج</th>
                      <th>الوكالة</th>
                      <th>التصنيف</th>
                      <th>السعر</th>
                      <th>الخيارات</th>
                      <th>تاريخ الإضافة</th>
                      <th>إجراء</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.pending_products.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <div className="flex gap-12" style={{ alignItems: 'center' }}>
                            <div className="table-thumb">
                              {p.images?.[0] ? <img src={p.images[0]} alt={p.name} /> : null}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div className="cell-main clamp-1" style={{ maxWidth: 220 }}>{p.name}</div>
                              <div className="cell-sub">{p.brand?.name || 'بدون ماركة'}</div>
                            </div>
                          </div>
                        </td>
                        <td className="small">{p.store?.name || '—'}</td>
                        <td className="small">{p.category?.name || '—'}</td>
                        <td className="nowrap strong">{formatSyp(p.price)}</td>
                        <td>{p.variants?.length || 0} خيار</td>
                        <td className="small muted nowrap">{formatDate(p.created_at)}</td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="btn btn-primary btn-xs"
                              disabled={approving === p.id || (p.variants?.length || 0) === 0}
                              onClick={() => void approve(p)}
                              title={(p.variants?.length || 0) === 0 ? 'أضف خيارات للمنتج أولاً' : 'اعتماد المنتج'}
                            >
                              {approving === p.id ? <span className="spinner spinner-light" style={{ width: 12, height: 12 }} /> : <IconCheckCircle size={14} />} اعتماد
                            </button>
                            <Link href={`/admin/products?approval_status=pending&q=${encodeURIComponent(p.name)}`} className="btn btn-outline btn-xs">مراجعة</Link>
                          </div>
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
