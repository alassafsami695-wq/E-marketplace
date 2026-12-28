'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import type { Order } from '@/lib/types';
import { ORDER_STATUS, formatDate, formatNumber, formatSyp } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import DashShell from '@/components/DashShell';
import Modal from '@/components/Modal';
import OrderTimeline from '@/components/OrderTimeline';
import ReturnCard from '@/components/ReturnCard';
import EmptyState from '@/components/EmptyState';
import { CommissionStatusBadge, OrderStatusBadge, PaymentStatusBadge } from '@/components/StatusBadge';
import {
  IconAlert, IconArrowLeft, IconArrowRight, IconBox, IconCheckCircle, IconClock, IconLayers, IconMapPin, IconRefresh, IconTruck, IconX,
} from '@/components/Icons';

const NEXT_STEP: Record<string, { to: string; label: string; icon: 'confirm' | 'box' | 'truck' | 'deliver'; hint: string }> = {
  pending_confirmation: {
    to: 'confirmed',
    label: 'تأكيد توفر القطع',
    icon: 'confirm',
    hint: 'سيتم تأكيد توفر القطع وخصمها من مخزون الوكالة، وتتحول حالة الطلب إلى «تم تأكيد التوفر».',
  },
  confirmed: { to: 'preparing', label: 'بدء التجهيز', icon: 'box', hint: 'ستظهر الحالة «قيد التجهيز» لدى الوكالة والزبون.' },
  preparing: { to: 'at_sorting', label: 'إرسال إلى نقطة الفرز', icon: 'truck', hint: 'سيتم نقل الطلب إلى مرحلة «في نقطة الفرز» لتجميع القطع.' },
  at_sorting: { to: 'shipped', label: 'شحن الطرد للزبون', icon: 'truck', hint: 'سيتم شحن الطرد من نقطة الفرز إلى عنوان الزبون وإشعاره.' },
  shipped: { to: 'delivered', label: 'تأكيد التسليم', icon: 'deliver', hint: 'سيتم تأكيد تسليم الطلب، تأكيد عمولة الوكالة، وتحصيل مبلغ الدفع عند الاستلام إن وُجد.' },
};

const STAGE_ORDER = ['pending_confirmation', 'confirmed', 'preparing', 'at_sorting', 'shipped', 'delivered'];

function nextStepOf(o: Order) {
  return NEXT_STEP[o.status] || null;
}

export default function AdminOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id || '');
  const router = useRouter();
  const { toast } = useToast();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const [advance, setAdvance] = useState<{ order: Order; to: string; label: string; hint: string } | null>(null);
  const [note, setNote] = useState('');
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [modalError, setModalError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ data: Order }>(`/admin/orders/${encodeURIComponent(id)}`);
      setOrder(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل الطلب');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) void load();
  }, [id, load]);

  const openAdvance = (target: Order) => {
    const step = nextStepOf(target);
    if (!step) return;
    setAdvance({ order: target, to: step.to, label: step.label, hint: step.hint });
    setNote('');
    setModalError('');
  };

  const submitAdvance = async () => {
    if (!advance) return;
    setModalError('');
    setBusy('advance');
    try {
      const res = await api<{ data: Order; message?: string }>(`/admin/orders/${advance.order.id}/status`, {
        method: 'POST',
        body: { status: advance.to, note: note.trim() || null },
      });
      toast(res.message || 'تم تحديث حالة الطلب بنجاح');
      setAdvance(null);
      if (advance.order.id === order?.id) setOrder(res.data);
      else await load();
    } catch (e) {
      setModalError(e instanceof Error ? e.message : 'تعذّر تحديث حالة الطلب');
    } finally {
      setBusy(null);
    }
  };

  const openCancel = (target: Order) => {
    setCancelTarget(target);
    setCancelReason('');
    setModalError('');
  };

  const submitCancel = async () => {
    if (!cancelTarget) return;
    setModalError('');
    if (!cancelReason.trim()) {
      setModalError('يرجى كتابة سبب الإلغاء.');
      return;
    }
    setBusy('cancel');
    try {
      const res = await api<{ data: Order; message?: string }>(`/admin/orders/${cancelTarget.id}/status`, {
        method: 'POST',
        body: { status: 'cancelled', cancel_reason: cancelReason.trim(), note: cancelReason.trim() },
      });
      toast(res.message || 'تم إلغاء الطلب');
      setCancelTarget(null);
      if (cancelTarget.id === order?.id) setOrder(res.data);
      else await load();
    } catch (e) {
      setModalError(e instanceof Error ? e.message : 'تعذّر إلغاء الطلب');
    } finally {
      setBusy(null);
    }
  };

  const canCancel = (o: Order) => !['delivered', 'cancelled'].includes(o.status);
  const isMaster = Boolean(order?.is_master);
  const children = order?.children || [];
  const items = order?.items || [];
  const step = order ? nextStepOf(order) : null;

  return (
    <DashShell
      role="admin"
      title={order ? `الطلب ${order.order_number}` : 'تفاصيل الطلب'}
      subtitle={order?.is_master ? 'طلب رئيسي — يشمل قطعاً من عدة وكالات' : order?.store?.name ? `الوكالة: ${order.store.name}` : 'إدارة مراحل الطلب'}
      actions={
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => router.push('/admin/orders')}>
            <IconArrowRight size={15} /> الطلبات
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()} disabled={loading}>
            <IconRefresh size={15} /> تحديث
          </button>
        </>
      }
    >
      {loading && !order ? (
        <div className="card page-loading" style={{ minHeight: 220 }}>
          <span className="spinner" /> جارٍ تحميل الطلب...
        </div>
      ) : error && !order ? (
        <div className="card">
          <EmptyState
            icon={<IconRefresh size={28} />}
            title="تعذّر تحميل الطلب"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
          />
        </div>
      ) : order ? (
        <>
          {/* Head */}
          <div className="card card-pad">
            <div className="flex-between" style={{ flexWrap: 'wrap', gap: 12 }}>
              <div className="flex gap-8 flex-wrap" style={{ alignItems: 'center' }}>
                <strong dir="ltr" style={{ fontSize: 19 }}>{order.order_number}</strong>
                <OrderStatusBadge status={order.status} label={order.status_label} />
                {order.is_master ? (
                  <span className="badge badge-accent"><IconLayers size={13} /> طلب رئيسي {children.length > 0 ? `— ${children.length} وكالة` : ''}</span>
                ) : null}
                {order.parent_id ? (
                  <Link href={`/admin/orders/${order.parent_id}`} className="badge badge-muted" style={{ textDecoration: 'none' }}>
                    <IconLayers size={13} /> طلب فرعي — عرض الطلب الرئيسي
                  </Link>
                ) : null}
                <span className="small muted">بتاريخ {formatDate(order.placed_at || order.created_at, true)}</span>
              </div>
              <div className="flex gap-8 flex-wrap" style={{ alignItems: 'center' }}>
                <PaymentStatusBadge status={order.payment_status} label={order.payment_status_label} />
                {step ? (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => openAdvance(order)}>
                    {step.icon === 'confirm' ? <IconCheckCircle size={16} /> : step.icon === 'box' ? <IconBox size={16} /> : step.icon === 'deliver' ? <IconHomeMini /> : <IconTruck size={16} />}
                    {step.label}
                  </button>
                ) : null}
                {canCancel(order) ? (
                  <button type="button" className="btn btn-outline btn-sm" style={{ color: 'var(--red)', borderColor: '#e9c4c4' }} onClick={() => openCancel(order)}>
                    <IconX size={15} /> إلغاء الطلب
                  </button>
                ) : null}
              </div>
            </div>
            <div className="mt-20">
              <OrderTimeline steps={order.steps} status={order.status} />
            </div>
            {order.status === 'cancelled' && order.cancel_reason ? (
              <div className="alert alert-error mt-16">
                <IconX size={18} style={{ flexShrink: 0, marginTop: 3 }} />
                <span><strong>سبب الإلغاء:</strong> {order.cancel_reason}</span>
              </div>
            ) : null}
          </div>

          {isMaster && children.length > 0 ? (
            <>
              {/* Master totals */}
              <div className="stat-grid">
                <div className="stat-card">
                  <span className="stat-label">إجمالي الطلب</span>
                  <span className="stat-value">{formatSyp(order.total)}</span>
                  <span className="stat-hint">يشمل الشحن الموحّد {order.shipping_total > 0 ? formatSyp(order.shipping_total) : 'المجاني'}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">قيمة القطع</span>
                  <span className="stat-value">{formatSyp(order.items_subtotal)}</span>
                  <span className="stat-hint">قبل الخصم والشحن</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">الخصم</span>
                  <span className="stat-value">{formatSyp(order.discount_total)}</span>
                  <span className="stat-hint">{order.coupon_code ? `كوبون ${order.coupon_code}` : 'بدون كوبون'}</span>
                </div>
                <div className="stat-card featured">
                  <span className="stat-label">عمولة المنصة</span>
                  <span className="stat-value">{formatSyp(order.commission_total || 0)}</span>
                  <span className="stat-hint">من الطلبات الفرعية غير الملغاة</span>
                </div>
              </div>

              {/* Children */}
              <div className="flex-col gap-12">
                {children.map((c) => {
                  const cStep = nextStepOf(c);
                  const cItems = c.items || [];
                  return (
                    <div key={c.id} className="card" style={{ overflow: 'hidden' }}>
                      <div className="card-head" style={{ flexWrap: 'wrap', gap: 10 }}>
                        <div className="flex gap-8 flex-wrap" style={{ alignItems: 'center' }}>
                          <span className="strong" dir="ltr">{c.order_number}</span>
                          <OrderStatusBadge status={c.status} label={c.status_label} />
                          <span className="small muted">الوكالة: <strong style={{ color: 'var(--ink-soft)' }}>{c.store?.name || '—'}</strong></span>
                        </div>
                        <div className="flex gap-8 flex-wrap" style={{ alignItems: 'center' }}>
                          {cStep ? (
                            <button type="button" className="btn btn-outline btn-xs" onClick={() => openAdvance(c)}>
                              {cStep.label}
                            </button>
                          ) : null}
                          {canCancel(c) ? (
                            <button type="button" className="btn btn-ghost btn-xs" style={{ color: 'var(--red)' }} onClick={() => openCancel(c)}>
                              <IconX size={13} /> إلغاء الفرعي
                            </button>
                          ) : null}
                          <Link href={`/admin/orders/${c.id}`} className="btn btn-ghost btn-xs">
                            عرض مستقل <IconArrowLeft size={13} />
                          </Link>
                        </div>
                      </div>
                      <div className="card-body" style={{ paddingTop: 8 }}>
                        {cItems.length === 0 ? (
                          <p className="small muted">لا توجد قطع.</p>
                        ) : (
                          cItems.map((item) => (
                            <div key={item.id} className="order-item-row">
                              <div className="table-thumb" style={{ width: 54, height: 72 }}>
                                {item.image ? <img src={item.image} alt={item.product_name} /> : null}
                              </div>
                              <div className="order-item-info">
                                <div className="order-item-title" style={{ cursor: 'default' }}>{item.product_name}</div>
                                <div className="order-item-meta">
                                  {item.brand_name ? `${item.brand_name} • ` : ''}
                                  {item.color} • {item.size} • الكمية {item.quantity}
                                  {item.status && item.status !== 'confirmed' ? ` • ${item.status_label}` : ''}
                                  {item.status === 'rejected' && item.rejection_reason ? ` (${item.rejection_reason})` : ''}
                                </div>
                              </div>
                              <div className="order-item-side">
                                <span className="strong">{formatSyp(item.line_total)}</span>
                                <span className="small muted">{formatSyp(item.unit_price)} × {item.quantity}</span>
                              </div>
                            </div>
                          ))
                        )}
                        <div className="flex-between small mt-12" style={{ flexWrap: 'wrap', gap: 8 }}>
                          <span className="muted">قطع: {formatSyp(c.items_subtotal)} • خصم: {formatSyp(c.discount_total)} • شحن: {c.shipping_total > 0 ? formatSyp(c.shipping_total) : 'مجاني'}</span>
                          <span><strong>إجمالي الفرعي:</strong> {formatSyp(c.total)}</span>
                        </div>
                        {c.commission ? (
                          <div className="flex gap-8 flex-wrap mt-8" style={{ alignItems: 'center' }}>
                            <CommissionStatusBadge status={c.commission.status} label={c.commission.status_label} />
                            <span className="xsmall muted">
                              عمولة المنصة {formatSyp(c.commission.amount)} ({formatNumber(c.commission.rate)}%) • صافي الوكالة {formatSyp(c.commission.agency_amount)}
                              {c.commission.payment_reference ? ` • تحويل ${c.commission.payment_reference}` : ''}
                            </span>
                          </div>
                        ) : null}
                        {c.status === 'cancelled' && c.cancel_reason ? (
                          <div className="xsmall mt-8" style={{ color: 'var(--red)' }}>سبب الإلغاء: {c.cancel_reason}</div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            /* Single / child order items */
            <div className="card" style={{ overflow: 'hidden' }}>
              <div className="card-head">
                <h2 className="card-title">قطع الطلب ({items.reduce((s, i) => s + i.quantity, 0)} قطعة)</h2>
                <span className="small muted">{items.length} سطر</span>
              </div>
              <div className="card-body" style={{ paddingTop: 8 }}>
                {items.length === 0 ? (
                  <p className="small muted">لا توجد قطع.</p>
                ) : (
                  items.map((item) => (
                    <div key={item.id} className="order-item-row">
                      <div className="table-thumb" style={{ width: 60, height: 80 }}>
                        {item.image ? <img src={item.image} alt={item.product_name} /> : null}
                      </div>
                      <div className="order-item-info">
                        <div className="order-item-title" style={{ cursor: 'default' }}>{item.product_name}</div>
                        <div className="order-item-meta">
                          {item.brand_name ? `${item.brand_name} • ` : ''}
                          اللون: {item.color} • المقاس: {item.size} • الكمية: {item.quantity}
                        </div>
                        <div className="order-item-meta">
                          {formatSyp(item.unit_price)} × {item.quantity}
                          {item.commission_rate !== undefined ? ` • عمولة المنصة ${formatNumber(item.commission_rate)}%` : ''}
                          {item.agency_earning !== undefined ? ` • صافي الوكالة ${formatSyp(item.agency_earning)}` : ''}
                        </div>
                        <div className="flex gap-8 flex-wrap mt-8" style={{ alignItems: 'center' }}>
                          <span className={`badge badge-${item.status === 'confirmed' ? 'green' : item.status === 'pending' ? 'amber' : item.status === 'rejected' ? 'red' : 'muted'}`}>{item.status_label}</span>
                          {item.status === 'rejected' && item.rejection_reason ? (
                            <span className="small" style={{ color: 'var(--red)' }}>سبب الرفض: {item.rejection_reason}</span>
                          ) : null}
                        </div>
                      </div>
                      <div className="order-item-side">
                        <span className="strong">{formatSyp(item.line_total)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          <div className="grid-2-1" style={{ alignItems: 'start' }}>
            <div className="flex-col gap-16">
              {/* Returns on this order */}
              {(order.return_requests || []).length > 0 ? (
                <div className="flex-col gap-12">
                  <h3 className="dash-section-title" style={{ margin: 0 }}>طلبات الاستبدال والإرجاع على هذا الطلب</h3>
                  {(order.return_requests || []).map((r) => (
                    <ReturnCard
                      key={r.id}
                      item={r}
                      showCustomer
                      showStore
                      showOrderLink={`/admin/orders/${r.order_id}`}
                      actions={<Link href="/admin/returns" className="btn btn-outline btn-sm">إدارة المرتجعات</Link>}
                    />
                  ))}
                </div>
              ) : null}

              {/* Order history log */}
              <div className="card card-pad">
                <h3 style={{ fontSize: 16, marginBottom: 12 }}><IconClock size={16} style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: 6 }} /> سجل تغييرات الحالة</h3>
                {order.histories && order.histories.length > 0 ? (
                  <div className="timeline">
                    {order.histories.map((h) => (
                      <div key={h.id} className="timeline-item is-done">
                        <span className="timeline-dot" />
                        <div className="timeline-title">{h.status_label}</div>
                        <div className="timeline-date">{formatDate(h.created_at, true)}</div>
                        {h.note ? <div className="timeline-note">{h.note}</div> : null}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="small muted">سيظهر سجل التحديثات هنا.</p>
                )}
              </div>

              {order.notes ? (
                <div className="soft-panel small">
                  <strong>ملاحظات الزبون على الطلب:</strong> {order.notes}
                </div>
              ) : null}
            </div>

            <aside className="flex-col gap-16">
              <div className="card card-pad">
                <h3 style={{ fontSize: 16, marginBottom: 12 }}>ملخص الطلب</h3>
                <div className="info-list">
                  <div className="info-row"><span className="k">المجموع الفرعي</span><span className="v">{formatSyp(order.items_subtotal)}</span></div>
                  {order.discount_total > 0 ? (
                    <div className="info-row">
                      <span className="k">الخصم{order.coupon_code ? ` (${order.coupon_code})` : ''}</span>
                      <span className="v" style={{ color: 'var(--green)' }}>− {formatSyp(order.discount_total)}</span>
                    </div>
                  ) : null}
                  <div className="info-row"><span className="k">الشحن الموحّد</span><span className="v">{order.shipping_total > 0 ? formatSyp(order.shipping_total) : 'مجاني'}</span></div>
                  <div className="info-row"><span className="k strong" style={{ color: 'var(--ink)' }}>إجمالي الطلب</span><span className="v" style={{ color: 'var(--ink)' }}>{formatSyp(order.total)}</span></div>
                  <div className="info-row"><span className="k">طريقة الدفع</span><span className="v">{order.payment_method_label}</span></div>
                  <div className="info-row"><span className="k">حالة الدفع</span><span className="v">{order.payment_status_label}</span></div>
                  {order.commission_total !== undefined ? (
                    <div className="info-row"><span className="k">إجمالي عمولة المنصة</span><span className="v">{formatSyp(order.commission_total)}</span></div>
                  ) : null}
                </div>
              </div>

              {order.commission ? (
                <div className="card card-pad">
                  <h3 style={{ fontSize: 16, marginBottom: 12 }}>عمولة الوكالة</h3>
                  <div className="flex gap-8 mb-12" style={{ alignItems: 'center' }}>
                    <CommissionStatusBadge status={order.commission.status} label={order.commission.status_label} />
                  </div>
                  <div className="info-list">
                    <div className="info-row"><span className="k">قاعدة الاحتساب (بعد الخصم)</span><span className="v">{formatSyp(order.commission.base_amount)}</span></div>
                    <div className="info-row"><span className="k">النسبة</span><span className="v">{formatNumber(order.commission.rate)}%</span></div>
                    <div className="info-row"><span className="k">عمولة المنصة</span><span className="v">{formatSyp(order.commission.amount)}</span></div>
                    <div className="info-row"><span className="k strong" style={{ color: 'var(--ink)' }}>صافي مستحق الوكالة</span><span className="v" style={{ color: 'var(--ink)' }}>{formatSyp(order.commission.agency_amount)}</span></div>
                    {order.commission.payment_reference ? (
                      <div className="info-row"><span className="k">مرجع التحويل</span><span className="v" dir="ltr">{order.commission.payment_reference}</span></div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="card card-pad">
                <h3 style={{ fontSize: 16, marginBottom: 12 }}><IconMapPin size={16} style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: 6 }} /> الزبون والتوصيل</h3>
                <div className="small" style={{ lineHeight: 1.95 }}>
                  <strong>{order.user?.name || order.shipping?.name}</strong>
                  {order.user?.email ? <div className="muted" dir="ltr" style={{ textAlign: 'right' }}>{order.user.email}</div> : null}
                  <span dir="ltr">{order.shipping?.phone}</span>
                  <br />
                  {order.shipping?.city}{order.shipping?.district ? `، ${order.shipping.district}` : ''}
                  <br />
                  <span className="muted">{order.shipping?.address}</span>
                </div>
                {order.store?.name ? (
                  <div className="alert alert-info mt-12" style={{ padding: '9px 12px' }}>
                    <IconTruck size={17} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span className="xsmall">الطلب مرتبط بوكالة: <strong>{order.store.name}</strong>{order.store.city ? ` — ${order.store.city}` : ''}</span>
                  </div>
                ) : null}
              </div>
            </aside>
          </div>

          {/* Advance modal */}
          <Modal
            open={Boolean(advance)}
            title={advance ? `تأكيد: ${advance.label}` : 'تحديث الحالة'}
            onClose={() => { if (busy !== 'advance') setAdvance(null); }}
            footer={
              <>
                <button type="button" className="btn btn-outline" onClick={() => setAdvance(null)} disabled={busy === 'advance'}>تراجع</button>
                <button type="button" className="btn btn-primary" onClick={() => void submitAdvance()} disabled={busy === 'advance'}>
                  {busy === 'advance' ? <><span className="spinner spinner-light" style={{ width: 15, height: 15 }} /> جارٍ التحديث...</> : 'تأكيد التحديث'}
                </button>
              </>
            }
          >
            {advance ? (
              <>
                <p style={{ lineHeight: 1.9 }}>{advance.hint}</p>
                <div className="soft-panel mt-12 small">
                  <strong>الطلب:</strong> <span dir="ltr">{advance.order.order_number}</span> — {advance.order.status_label}

                  {' → '}
                  <strong>{ORDER_STATUS[advance.to]?.label || advance.to}</strong>
                  {advance.order.is_master ? (
                    <>
                      <br />
                      الطلب رئيسي ويشمل {advance.order.children?.length || 0} طلب فرعي. سيتم تطبيق الانتقال على الطلبات الفرعية المؤهلة (مع تخطي ما تجاوز هذه المرحلة).
                    </>
                  ) : null}
                </div>
                {modalError ? (
                  <div className="alert alert-error mt-12" role="alert">
                    <IconAlert size={17} style={{ flexShrink: 0, marginTop: 3 }} />
                    <span>{modalError}</span>
                  </div>
                ) : null}
                <div className="field mt-12">
                  <label className="label" htmlFor="advance-note">ملاحظة تُضاف لسجل الطلب (اختياري)</label>
                  <input id="advance-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثال: تم الشحن عبر شركة التوصيل..." maxLength={400} />
                </div>
              </>
            ) : null}
          </Modal>

          {/* Cancel modal */}
          <Modal
            open={Boolean(cancelTarget)}
            title="إلغاء الطلب"
            onClose={() => { if (busy !== 'cancel') setCancelTarget(null); }}
            footer={
              <>
                <button type="button" className="btn btn-outline" onClick={() => setCancelTarget(null)} disabled={busy === 'cancel'}>تراجع</button>
                <button type="button" className="btn btn-danger" onClick={() => void submitCancel()} disabled={busy === 'cancel'}>
                  {busy === 'cancel' ? <><span className="spinner spinner-light" style={{ width: 15, height: 15 }} /> جارٍ الإلغاء...</> : 'تأكيد إلغاء الطلب'}
                </button>
              </>
            }
          >
            {cancelTarget ? (
              <>
                <div className="alert alert-warn mb-16">
                  <IconAlert size={18} style={{ flexShrink: 0, marginTop: 3 }} />
                  <span>
                    سيتم إلغاء الطلب <strong dir="ltr">{cancelTarget.order_number}</strong> وإعادة الكميات المؤكدة إلى المخزون، وإلغاء عمولة الوكالة، وإشعار الزبون.
                    {cancelTarget.is_master
                      ? ' الطلب رئيسي: سيتم إلغاء جميع الطلبات الفرعية غير المُسلَّمة (لا يمكن الإلغاء إذا كان أحدها مُسلَّماً).'
                      : ' لا يمكن التراجع عن الإلغاء.'}
                  </span>
                </div>
                {modalError ? (
                  <div className="alert alert-error mb-12" role="alert">
                    <IconAlert size={17} style={{ flexShrink: 0, marginTop: 3 }} />
                    <span>{modalError}</span>
                  </div>
                ) : null}
                <div className="field">
                  <label className="label" htmlFor="cancel-reason">سبب الإلغاء <span className="req">*</span></label>
                  <textarea
                    id="cancel-reason"
                    className="textarea"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="مثال: تعذّر توفير القطع من الوكالة / طلب الزبون الإلغاء / تأخر الشحن..."
                    maxLength={300}
                    required
                  />
                </div>
              </>
            ) : null}
          </Modal>
        </>
      ) : null}
    </DashShell>
  );
}

/* أيقونة منزل صغيرة للاستخدام المحلي */
function IconHomeMini() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
      <path d="M9.5 21v-6h5v6" />
    </svg>
  );
}
