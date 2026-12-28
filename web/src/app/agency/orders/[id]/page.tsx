'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import type { Order, OrderItem } from '@/lib/types';
import { formatDate, formatNumber, formatSyp } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import DashShell from '@/components/DashShell';
import Modal from '@/components/Modal';
import OrderTimeline from '@/components/OrderTimeline';
import ReturnCard from '@/components/ReturnCard';
import EmptyState from '@/components/EmptyState';
import {
  IconAlert, IconArrowRight, IconBox, IconCheck, IconCheckCircle, IconClock, IconLayers, IconMapPin, IconRefresh, IconReturn, IconTruck, IconX,
} from '@/components/Icons';

export default function AgencyOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const id = String(params?.id || '');
  const router = useRouter();
  const { toast } = useToast();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  // نافذة رفض قطعة
  const [rejectItem, setRejectItem] = useState<OrderItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');

  // نافذة تحديث الحالة (تجهيز / فرز)
  const [statusModal, setStatusModal] = useState<'preparing' | 'at_sorting' | null>(null);
  const [statusNote, setStatusNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ data: Order }>(`/agency/orders/${encodeURIComponent(id)}`);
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

  const confirmOrder = async () => {
    if (!order) return;
    setActionBusy('confirm');
    try {
      const res = await api<{ data: Order; message?: string }>(`/agency/orders/${order.id}/confirm`, { method: 'POST' });
      setOrder(res.data);
      toast(res.message || 'تم تأكيد توفر القطع بنجاح وتم إشعار الزبون.');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر تأكيد الطلب', 'error');
    } finally {
      setActionBusy(null);
    }
  };

  const submitReject = async () => {
    if (!order || !rejectItem) return;
    setRejectError('');
    if (!rejectReason.trim()) {
      setRejectError('يرجى كتابة سبب عدم التوفر.');
      return;
    }
    setActionBusy('reject');
    try {
      const res = await api<{ data: Order; message?: string }>(`/agency/orders/${order.id}/items/${rejectItem.id}/reject`, {
        method: 'POST',
        body: { reason: rejectReason.trim() },
      });
      setOrder(res.data);
      toast(res.message || 'تم رفض القطعة وتحديث الطلب وإشعار الزبون.');
      setRejectItem(null);
      setRejectReason('');
    } catch (e) {
      setRejectError(e instanceof Error ? e.message : 'تعذّر رفض القطعة');
    } finally {
      setActionBusy(null);
    }
  };

  const submitStatus = async () => {
    if (!order || !statusModal) return;
    setActionBusy('status');
    try {
      const res = await api<{ data: Order; message?: string }>(`/agency/orders/${order.id}/status`, {
        method: 'POST',
        body: { status: statusModal, note: statusNote.trim() || null },
      });
      setOrder(res.data);
      toast(res.message || 'تم تحديث حالة الطلب بنجاح.');
      setStatusModal(null);
      setStatusNote('');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر تحديث الحالة', 'error');
    } finally {
      setActionBusy(null);
    }
  };

  const items = order?.items || [];
  const pendingItems = items.filter((i) => i.status === 'pending');
  const confirmedItems = items.filter((i) => i.status === 'confirmed');
  const counter = order?.status === 'pending_confirmation';
  const canConfirm = counter && pendingItems.length > 0;
  const canPrepare = order?.status === 'confirmed';
  const canSorting = order?.status === 'preparing';

  return (
    <DashShell
      role="agency"
      title={order ? `الطلب ${order.order_number}` : 'تفاصيل الطلب'}
      subtitle="راجعي القطع، أكّدي التوفر، وحدّثي مرحلة التنفيذ."
      actions={
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => router.push('/agency/orders')}>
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
          {/* ------------------------------ Order head ------------------------------ */}
          <div className="card card-pad">
            <div className="flex-between" style={{ flexWrap: 'wrap', gap: 12 }}>
              <div className="flex gap-8 flex-wrap" style={{ alignItems: 'center' }}>
                <strong dir="ltr" style={{ fontSize: 18 }}>{order.order_number}</strong>
                <span className={`badge badge-${order.status === 'delivered' ? 'green' : order.status === 'cancelled' ? 'red' : order.status === 'pending_confirmation' ? 'amber' : 'blue'}`}>
                  {order.status_label}
                </span>
                {order.parent_id ? (
                  <span className="badge badge-accent"><IconLayers size={13} /> طلب فرعي من طلب مقسّم</span>
                ) : null}
                <span className="small muted">بتاريخ {formatDate(order.placed_at || order.created_at, true)}</span>
              </div>
              <div className="flex gap-8 flex-wrap">
                {order.status === 'delivered' ? (
                  <span className="badge badge-green"><IconCheckCircle size={14} /> تم التسليم للزبون</span>
                ) : null}
                {order.status === 'cancelled' ? (
                  <span className="badge badge-red"><IconX size={14} /> ملغي</span>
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

          {/* ------------------------------ Action bar ------------------------------ */}
          {canConfirm || canPrepare || canSorting ? (
            <div className={`card card-pad ${canConfirm ? '' : ''}`} style={canConfirm ? { borderColor: '#efd9ad', background: '#fffdf8' } : undefined}>
              <div className="flex-between" style={{ flexWrap: 'wrap', gap: 14 }}>
                <div>
                  {canConfirm ? (
                    <>
                      <strong style={{ fontSize: 15 }}><IconClock size={17} style={{ display: 'inline', verticalAlign: '-3px', marginInlineEnd: 6, color: 'var(--amber)' }} /> الطلب قيد التأكيد من الوكالة</strong>
                      <p className="small muted" style={{ marginTop: 4, lineHeight: 1.8 }}>
                        تأكدي من توفر جميع القطع بالكمية المطلوبة ثم اضغطي «تأكيد توفر القطع». إن لم تتوفر قطعة يمكنك رفضها مع ذكر السبب وسيُحدَّث
                        الطلب وإجماليه تلقائياً ويُشعَر الزبون.
                      </p>
                    </>
                  ) : canPrepare ? (
                    <>
                      <strong style={{ fontSize: 15 }}><IconBox size={17} style={{ display: 'inline', verticalAlign: '-3px', marginInlineEnd: 6 }} /> الطلب مؤكد — جاهز للتجهيز</strong>
                      <p className="small muted" style={{ marginTop: 4 }}>ابدئي بتجهيز القطع وتغليفها بعناية، ثم حدّثي الحالة إلى «قيد التجهيز».</p>
                    </>
                  ) : (
                    <>
                      <strong style={{ fontSize: 15 }}><IconTruck size={17} style={{ display: 'inline', verticalAlign: '-3px', marginInlineEnd: 6 }} /> الطلب قيد التجهيز</strong>
                      <p className="small muted" style={{ marginTop: 4 }}>بعد إنهاء التجهيز والتغليف أرسلي القطع إلى نقطة الفرز الموحّدة وحدّثي الحالة إلى «في نقطة الفرز».</p>
                    </>
                  )}
                </div>
                <div className="flex gap-8 flex-wrap">
                  {canConfirm ? (
                    <button type="button" className="btn btn-primary" onClick={() => void confirmOrder()} disabled={actionBusy === 'confirm'}>
                      {actionBusy === 'confirm' ? <><span className="spinner spinner-light" style={{ width: 16, height: 16 }} /> جارٍ التأكيد...</> : <><IconCheckCircle size={18} /> تأكيد توفر جميع القطع</>}
                    </button>
                  ) : null}
                  {canPrepare ? (
                    <button type="button" className="btn btn-primary" onClick={() => { setStatusModal('preparing'); setStatusNote(''); }}>
                      <IconBox size={18} /> بدء التجهيز
                    </button>
                  ) : null}
                  {canSorting ? (
                    <button type="button" className="btn btn-primary" onClick={() => { setStatusModal('at_sorting'); setStatusNote(''); }}>
                      <IconTruck size={18} /> إرسال إلى نقطة الفرز
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          <div className="grid-2-1" style={{ alignItems: 'start' }}>
            {/* ------------------------------ Items ------------------------------ */}
            <div className="flex-col gap-16">
              <div className="card" style={{ overflow: 'hidden' }}>
                <div className="card-head">
                  <h2 className="card-title">قطع الطلب ({items.reduce((s, i) => s + i.quantity, 0)} قطعة)</h2>
                  <span className="small muted">{pendingItems.length} قيد التأكيد • {confirmedItems.length} مؤكدة</span>
                </div>
                <div className="card-body" style={{ paddingTop: 8 }}>
                  {items.length === 0 ? (
                    <p className="small muted">لا توجد قطع.</p>
                  ) : (
                    items.map((item) => (
                      <div key={item.id} className="order-item-row">
                        <div className="table-thumb" style={{ width: 64, height: 84 }}>
                          {item.image ? <img src={item.image} alt={item.product_name} /> : null}
                        </div>
                        <div className="order-item-info">
                          <div className="order-item-title" style={{ cursor: 'default' }}>{item.product_name}</div>
                          <div className="order-item-meta">
                            {item.brand_name ? `${item.brand_name} • ` : ''}
                            اللون: {item.color} • المقاس: {item.size} • الكمية: {item.quantity}
                          </div>
                          <div className="order-item-meta">
                            سعر القطعة: {formatSyp(item.unit_price)} • الإجمالي: <strong style={{ color: 'var(--ink-soft)' }}>{formatSyp(item.line_total)}</strong>
                            {item.commission_rate !== undefined ? ` • عمولة المنصة ${formatNumber(item.commission_rate)}%` : ''}
                            {item.agency_earning !== undefined ? ` • صافي الوكالة ${formatSyp(item.agency_earning)}` : ''}
                          </div>
                          <div className="flex gap-8 flex-wrap mt-8" style={{ alignItems: 'center' }}>
                            <span className={`badge badge-${item.status === 'confirmed' ? 'green' : item.status === 'pending' ? 'amber' : item.status === 'rejected' ? 'red' : 'muted'}`}>
                              {item.status_label}
                            </span>
                            {item.status === 'rejected' && item.rejection_reason ? (
                              <span className="small" style={{ color: 'var(--red)' }}>السبب: {item.rejection_reason}</span>
                            ) : null}
                            {item.status === 'pending' && canConfirm ? (
                              <button
                                type="button"
                                className="btn btn-outline btn-xs"
                                style={{ color: 'var(--red)', borderColor: '#e9c4c4' }}
                                onClick={() => { setRejectItem(item); setRejectReason(''); setRejectError(''); }}
                              >
                                <IconX size={14} /> رفض القطعة (غير متوفرة)
                              </button>
                            ) : null}
                          </div>
                        </div>
                        <div className="order-item-side">
                          <span className="strong">{formatSyp(item.line_total)}</span>
                          <span className="small muted">{formatSyp(item.unit_price)} × {item.quantity}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Return requests for agency */}
              {order.return_requests && order.return_requests.length > 0 ? (
                <div className="flex-col gap-12">
                  <h3 className="dash-section-title" style={{ margin: 0 }}>طلبات الاستبدال والإرجاع</h3>
                  {order.return_requests.map((r) => (
                    <ReturnCard
                      key={r.id}
                      item={r}
                      actions={<Link href="/agency/returns" className="btn btn-outline btn-sm"><IconReturn size={15} /> إدارة المرتجعات</Link>}
                    />
                  ))}
                </div>
              ) : null}

              {order.notes ? (
                <div className="soft-panel small">
                  <strong>ملاحظات الزبون على الطلب:</strong> {order.notes}
                </div>
              ) : null}
            </div>

            {/* ------------------------------ Sidebar ------------------------------ */}
            <aside className="flex-col gap-16">
              <div className="card card-pad">
                <h3 style={{ fontSize: 16, marginBottom: 12 }}>ملخص الطلب</h3>
                <div className="info-list">
                  <div className="info-row">
                    <span className="k">المجموع الفرعي</span>
                    <span className="v">{formatSyp(order.items_subtotal)}</span>
                  </div>
                  {order.discount_total > 0 ? (
                    <div className="info-row">
                      <span className="k">الخصم{order.coupon_code ? ` (${order.coupon_code})` : ''}</span>
                      <span className="v" style={{ color: 'var(--green)' }}>− {formatSyp(order.discount_total)}</span>
                    </div>
                  ) : null}
                  <div className="info-row">
                    <span className="k">الشحن الموحّد</span>
                    <span className="v">{order.shipping_total > 0 ? formatSyp(order.shipping_total) : 'مجاني'}</span>
                  </div>
                  <div className="info-row">
                    <span className="k strong" style={{ color: 'var(--ink)' }}>إجمالي الطلب</span>
                    <span className="v" style={{ color: 'var(--ink)' }}>{formatSyp(order.total)}</span>
                  </div>
                  <div className="info-row">
                    <span className="k">طريقة الدفع</span>
                    <span className="v">{order.payment_method_label}</span>
                  </div>
                  <div className="info-row">
                    <span className="k">حالة الدفع</span>
                    <span className="v">{order.payment_status_label}</span>
                  </div>
                  {order.commission_total !== undefined ? (
                    <div className="info-row">
                      <span className="k">إجمالي عمولة المنصة</span>
                      <span className="v">{formatSyp(order.commission_total)}</span>
                    </div>
                  ) : null}
                </div>
                <p className="hint" style={{ marginTop: 10 }}>
                  تُخصم عمولة المنصة من قيمة القطع، ويُحوَّل صافي مستحقاتك بعد تأكيد التسليم وفق جدول التسويات.
                </p>
              </div>

              <div className="card card-pad">
                <h3 style={{ fontSize: 16, marginBottom: 12 }}><IconMapPin size={16} style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: 6 }} /> بيانات الزبون والتوصيل</h3>
                <div className="small" style={{ lineHeight: 1.95 }}>
                  <strong>{order.user?.name || order.shipping?.name}</strong>
                  {order.user?.email ? <div className="muted" dir="ltr" style={{ textAlign: 'right' }}>{order.user.email}</div> : null}
                  <span dir="ltr">{order.shipping?.phone}</span>
                  <br />
                  {order.shipping?.city}{order.shipping?.district ? `، ${order.shipping.district}` : ''}
                  <br />
                  <span className="muted">{order.shipping?.address}</span>
                </div>
                <div className="alert alert-info mt-12" style={{ padding: '9px 12px' }}>
                  <IconLayers size={17} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span className="xsmall">لا تشحني الطلب مباشرة للزبون — أرسليه إلى نقطة الفرز الموحّدة لتُجمع كل قطع الطلب في طرد واحد.</span>
                </div>
              </div>

              <div className="card card-pad">
                <h3 style={{ fontSize: 16, marginBottom: 12 }}>سجل الطلب</h3>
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
            </aside>
          </div>

          {/* ------------------------------ Reject item modal ------------------------------ */}
          <Modal
            open={Boolean(rejectItem)}
            title="رفض قطعة غير متوفرة"
            onClose={() => { if (actionBusy !== 'reject') setRejectItem(null); }}
            footer={
              <>
                <button type="button" className="btn btn-outline" onClick={() => setRejectItem(null)} disabled={actionBusy === 'reject'}>تراجع</button>
                <button type="button" className="btn btn-danger" onClick={() => void submitReject()} disabled={actionBusy === 'reject'}>
                  {actionBusy === 'reject' ? <><span className="spinner spinner-light" style={{ width: 15, height: 15 }} /> جارٍ الرفض...</> : 'تأكيد رفض القطعة'}
                </button>
              </>
            }
          >
            {rejectItem ? (
              <>
                <div className="alert alert-warn mb-16">
                  <IconAlert size={18} style={{ flexShrink: 0, marginTop: 3 }} />
                  <span>
                    سيتم خصم القطعة «<strong>{rejectItem.product_name}</strong>» ({rejectItem.size} / {rejectItem.color}) من الطلب، وسيُحدَّث إجمالي الطلب
                    تلقائياً ويُشعَر الزبون. إذا رفضتِ جميع القطع سيُلغى الطلب بالكامل.
                  </span>
                </div>
                {rejectError ? (
                  <div className="alert alert-error mb-12" role="alert">
                    <IconX size={17} style={{ flexShrink: 0, marginTop: 3 }} />
                    <span>{rejectError}</span>
                  </div>
                ) : null}
                <div className="field">
                  <label className="label" htmlFor="reject-reason">سبب عدم التوفر <span className="req">*</span></label>
                  <textarea
                    id="reject-reason"
                    className="textarea"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="مثال: نفدت الكمية لدى الوكالة، أو المقاس غير متوفر حالياً."
                    maxLength={300}
                    required
                  />
                </div>
              </>
            ) : null}
          </Modal>

          {/* ------------------------------ Status modal ------------------------------ */}
          <Modal
            open={Boolean(statusModal)}
            title={statusModal === 'at_sorting' ? 'إرسال إلى نقطة الفرز' : 'بدء تجهيز الطلب'}
            onClose={() => { if (actionBusy !== 'status') setStatusModal(null); }}
            footer={
              <>
                <button type="button" className="btn btn-outline" onClick={() => setStatusModal(null)} disabled={actionBusy === 'status'}>تراجع</button>
                <button type="button" className="btn btn-primary" onClick={() => void submitStatus()} disabled={actionBusy === 'status'}>
                  {actionBusy === 'status' ? <><span className="spinner spinner-light" style={{ width: 15, height: 15 }} /> جارٍ التحديث...</> : 'تأكيد التحديث'}
                </button>
              </>
            }
          >
            <p style={{ lineHeight: 1.9 }}>
              {statusModal === 'at_sorting'
                ? 'بعد التأكيد ستُرسل القطع إلى نقطة الفرز الموحّدة لدينا لتُفحص وتُجمع مع قطع باقي الوكالات في طرد واحد للزبون. لا تُشحن القطع مباشرة للزبون.'
                : 'ستُظهر حالة الطلب للزبون «قيد التجهيز». جهّزي القطع وغلفيها بعناية ثم أرسليها لاحقاً إلى نقطة الفرز.'}
            </p>
            <div className="field mt-12">
              <label className="label" htmlFor="status-note">ملاحظة (اختياري)</label>
              <input id="status-note" className="input" value={statusNote} onChange={(e) => setStatusNote(e.target.value)} placeholder="ملاحظة تُضاف لسجل الطلب" maxLength={300} />
            </div>
          </Modal>
        </>
      ) : null}
    </DashShell>
  );
}
