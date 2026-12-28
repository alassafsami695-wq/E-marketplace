'use client';

import OrderProtection from '@/components/OrderProtection';
import { RETURN_REASONS } from '@/lib/types';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import type { Order, OrderItem, ReturnRequest } from '@/lib/types';
import { formatDate, formatSyp } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import EmptyState from '@/components/EmptyState';
import Modal from '@/components/Modal';
import OrderTimeline from '@/components/OrderTimeline';
import ReturnCard from '@/components/ReturnCard';
import {
  IconArrowRight, IconBag, IconCash, IconClock, IconCreditCard, IconLayers, IconMapPin, IconRefresh, IconReturn, IconTruck, IconX,
} from '@/components/Icons';

interface ReturnTarget {
  item: OrderItem;
  order: Order;
}

export default function AccountOrderDetailPage() {
  const params = useParams<{ orderNumber: string }>();
  const orderNumber = decodeURIComponent(String(params?.orderNumber || ''));
  const router = useRouter();
  const { toast } = useToast();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFoundState, setNotFoundState] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);

  // نافذة طلب الاستبدال / الإرجاع
  const [returnTarget, setReturnTarget] = useState<ReturnTarget | null>(null);
  const [reasonCode, setReasonCode] = useState('size_fit');
  const [returnType, setReturnType] = useState<'exchange' | 'return'>('exchange');
  const [requestedSize, setRequestedSize] = useState('');
  const [reason, setReason] = useState('');
  const [returnBusy, setReturnBusy] = useState(false);
  const [returnError, setReturnError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ data: Order }>(`/orders/${encodeURIComponent(orderNumber)}`);
      setOrder(res.data);
      setNotFoundState(false);
    } catch (e) {
      const status = (e as { status?: number })?.status;
      if (status === 404) setNotFoundState(true);
      else setError(e instanceof Error ? e.message : 'تعذّر تحميل الطلب');
    } finally {
      setLoading(false);
    }
  }, [orderNumber]);

  useEffect(() => {
    if (orderNumber) void load();
  }, [orderNumber, load]);

  const sections: { order: Order; items: OrderItem[]; key: string }[] = useMemo(() => {
    if (!order) return [];
    if (order.children && order.children.length > 0) {
      return order.children.map((c) => ({ order: c, items: c.items || [], key: c.order_number }));
    }
    return [{ order, items: order.items || [], key: order.order_number }];
  }, [order]);

  const allReturns: ReturnRequest[] = useMemo(() => {
    if (!order) return [];
    const map = new Map<number, ReturnRequest>();
    (order.return_requests || []).forEach((r) => map.set(r.id, r));
    (order.children || []).forEach((c) => (c.return_requests || []).forEach((r) => map.set(r.id, r)));
    return Array.from(map.values()).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  }, [order]);

  const openReturnModal = (item: OrderItem, parent: Order) => {
    setReturnTarget({ item, order: parent });
    setReturnType('exchange');
    setRequestedSize('');
    setReason('');
    setReasonCode('size_fit');
    setReturnError('');
  };

  const submitReturn = async (e: FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    setReturnError('');
    if (!reason.trim()) {
      setReturnError('يرجى كتابة سبب طلب الاستبدال أو الإرجاع.');
      return;
    }
    if (returnType === 'exchange' && !requestedSize.trim()) {
      setReturnError('يرجى تحديد المقاس المطلوب.');
      return;
    }
    if (returnType === 'exchange' && requestedSize.trim() === returnTarget.item.size) {
      setReturnError('يرجى اختيار مقاس مختلف عن المقاس الحالي.');
      return;
    }
    setReturnBusy(true);
    try {
      const payload: Record<string, unknown> = {
        order_item_id: returnTarget.item.id,
        type: returnType,
        reason_code: reasonCode,
        reason: reason.trim(),
      };
      if (returnType === 'exchange') payload.requested_size = requestedSize.trim();
      const res = await api<{ message?: string }>('/returns', { method: 'POST', body: payload });
      toast(res.message || 'تم تقديم الطلب بنجاح، ستراجعه الوكالة قريباً.');
      setReturnTarget(null);
      await load();
    } catch (err) {
      setReturnError(err instanceof Error ? err.message : 'تعذّر تقديم الطلب');
    } finally {
      setReturnBusy(false);
    }
  };

  const doCancel = async () => {
    if (!order) return;
    setCancelling(true);
    try {
      const res = await api<{ data: Order; message?: string }>(`/orders/${encodeURIComponent(order.order_number)}/cancel`, {
        method: 'POST',
        body: { reason: cancelReason.trim() || undefined },
      });
      toast(res.message || 'تم إلغاء الطلب بنجاح');
      setCancelOpen(false);
      setCancelReason('');
      setOrder(res.data);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر إلغاء الطلب', 'error');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="card page-loading" style={{ minHeight: 220 }}>
        <span className="spinner" /> جارٍ تحميل تفاصيل الطلب...
      </div>
    );
  }

  if (notFoundState) {
    return (
      <div className="card">
        <EmptyState
          icon={<IconBag size={28} />}
          title="الطلب غير موجود"
          text="لم نعثر على هذا الطلب ضمن طلباتك. تأكدي من رقم الطلب أو عودي إلى قائمة طلباتك."
          action={<Link href="/account/orders" className="btn btn-primary btn-sm">العودة إلى طلباتي</Link>}
        />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="card">
        <EmptyState
          icon={<IconRefresh size={26} />}
          title="تعذّر تحميل الطلب"
          text={error}
          action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
        />
      </div>
    );
  }

  const sizeSuggestions = Array.from(new Set(['XS', 'S', 'M', 'L', 'XL', 'XXL', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45']));
  const targetItem = returnTarget?.item;

  return (
    <div className="flex-col gap-16">
      {/* ------------------------------ Header ------------------------------ */}
      <div className="flex-between" style={{ flexWrap: 'wrap' }}>
        <div className="flex gap-12 flex-wrap" style={{ alignItems: 'center' }}>
          <Link href="/account/orders" className="btn btn-ghost btn-sm">
            <IconArrowRight size={16} /> طلباتي
          </Link>
          <h2 className="dash-section-title" style={{ margin: 0 }} dir="ltr">{order.order_number}</h2>
          <span className={`badge badge-${order.status === 'delivered' ? 'green' : order.status === 'cancelled' ? 'red' : order.status === 'pending_confirmation' ? 'amber' : 'blue'}`}>
            {order.status_label}
          </span>
          {order.is_split ? (
            <span className="badge badge-accent"><IconLayers size={13} /> طلب مقسّم — {order.children?.length || 0} وكالات</span>
          ) : null}
        </div>
        <div className="flex gap-8 flex-wrap">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()}>
            <IconRefresh size={15} /> تحديث
          </button>
          {order.can_cancel ? (
            <button type="button" className="btn btn-danger btn-sm" onClick={() => setCancelOpen(true)}>
              <IconX size={15} /> إلغاء الطلب
            </button>
          ) : null}
        </div>
      </div>

      {order.status === 'pending_confirmation' ? (
        <div className="alert alert-warn">
          <IconClock size={19} style={{ flexShrink: 0, marginTop: 3 }} />
          <span>
            <strong>قيد التأكيد من الوكالة:</strong> تتأكد الوكالة الآن من توفر قطعك. لا يُخصم منك شيء قبل التأكيد، ويمكنك إلغاء الطلب مجاناً
            قبل ذلك.
          </span>
        </div>
      ) : null}

      {order.status === 'cancelled' ? (
        <div className="alert alert-error">
          <IconX size={19} style={{ flexShrink: 0, marginTop: 3 }} />
          <span>
            <strong>تم إلغاء هذا الطلب</strong>
            {order.cancelled_at ? ` بتاريخ ${formatDate(order.cancelled_at, true)}` : ''}
            {order.cancel_reason ? ` — السبب: ${order.cancel_reason}` : ''}.
          </span>
        </div>
      ) : null}

      {/* ------------------------------ Timeline ------------------------------ */}
      <div className="card card-pad">
        <div className="flex-between mb-16" style={{ flexWrap: 'wrap' }}>
          <h3 style={{ fontSize: 17, margin: 0 }}>تتبع الطلب</h3>
          <span className="small muted">تاريخ الطلب: {formatDate(order.placed_at || order.created_at, true)}</span>
        </div>
        <OrderTimeline steps={order.steps} status={order.status} />
      </div>

      <div className="grid-2-1" style={{ alignItems: 'start' }}>
        <div className="flex-col gap-16">
          {sections.map((section) => <OrderProtection key={section.key} order={section.order} refresh={load} />)}
          {/* ------------------------------ Items per store ------------------------------ */}
          {sections.map((sec) => {
            const delivered = sec.order.status === 'delivered';
            return (
              <div key={sec.key} className="card" style={{ overflow: 'hidden' }}>
                <div className="card-head" style={{ flexWrap: 'wrap' }}>
                  <div className="flex gap-8 flex-wrap" style={{ alignItems: 'center' }}>
                    {sec.order.store?.name ? <strong style={{ fontSize: 15 }}>وكالة {sec.order.store.name}</strong> : <strong style={{ fontSize: 15 }}>القطع</strong>}
                    {order.children && order.children.length > 0 ? (
                      <span className="small muted" dir="ltr">{sec.order.order_number}</span>
                    ) : null}
                    <span className={`badge badge-${delivered ? 'green' : sec.order.status === 'cancelled' ? 'red' : sec.order.status === 'pending_confirmation' ? 'amber' : 'blue'}`}>
                      {sec.order.status_label}
                    </span>
                  </div>
                  {order.children && order.children.length > 0 ? (
                    <div style={{ minWidth: 260, flex: '1 1 260px', maxWidth: 460 }}>
                      <OrderTimeline steps={sec.order.steps} status={sec.order.status} />
                    </div>
                  ) : null}
                </div>

                <div className="card-body" style={{ paddingTop: 6 }}>
                  {sec.items.map((item) => {
                    const canReturn = delivered && sec.order.can_request_return && item.status === 'confirmed' && !item.has_return_request;
                    return (
                      <div key={item.id} className="order-item-row">
                        <div className="table-thumb" style={{ width: 64, height: 84 }}>
                          {item.image ? <img src={item.image} alt={item.product_name} /> : null}
                        </div>
                        <div className="order-item-info">
                          <Link href={`/product/${item.product_slug}`} className="order-item-title">{item.product_name}</Link>
                          <div className="order-item-meta">
                            {item.brand_name ? `${item.brand_name} • ` : ''}
                            اللون: {item.color} • المقاس: {item.size} • الكمية: {item.quantity}
                          </div>
                          <div className="flex gap-8 flex-wrap mt-8" style={{ alignItems: 'center' }}>
                            <span className={`badge badge-${item.status === 'confirmed' ? 'green' : item.status === 'pending' ? 'amber' : item.status === 'rejected' ? 'red' : 'muted'}`}>
                              {item.status_label}
                            </span>
                            {item.status === 'rejected' && item.rejection_reason ? (
                              <span className="small" style={{ color: 'var(--red)' }}>السبب: {item.rejection_reason}</span>
                            ) : null}
                            {item.has_return_request ? (
                              <span className="badge badge-blue"><IconReturn size={12} /> يوجد طلب استبدال/إرجاع</span>
                            ) : null}
                            {canReturn ? (
                              <button type="button" className="btn btn-outline btn-xs" onClick={() => openReturnModal(item, sec.order)}>
                                <IconReturn size={14} /> طلب استبدال / إرجاع
                              </button>
                            ) : null}
                          </div>
                        </div>
                        <div className="order-item-side">
                          <span className="strong">{formatSyp(item.line_total)}</span>
                          <span className="small muted">{formatSyp(item.unit_price)} × {item.quantity}</span>
                        </div>
                      </div>
                    );
                  })}

                  {delivered ? (
                    <p className="hint" style={{ marginTop: 10 }}>
                      يمكنك طلب استبدال المقاس أو الإرجاع خلال 3 أيام من الاستلام بشرط بقاء القطعة بحالتها الأصلية. اضغطي «طلب استبدال / إرجاع» بجانب
                      القطعة.
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}

          {/* ------------------------------ Return requests ------------------------------ */}
          {allReturns.length > 0 ? (
            <div className="flex-col gap-12">
              <h3 className="dash-section-title" style={{ margin: 0 }}>طلبات الاستبدال والإرجاع لهذا الطلب</h3>
              {allReturns.map((r) => (
                <ReturnCard key={r.id} item={r} />
              ))}
            </div>
          ) : null}
        </div>

        {/* ------------------------------ Sidebar ------------------------------ */}
        <aside className="flex-col gap-16">
          <div className="card card-pad">
            <h3 style={{ fontSize: 16, marginBottom: 12 }}>ملخص الدفع</h3>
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
                <span className="k strong" style={{ color: 'var(--ink)' }}>الإجمالي</span>
                <span className="v" style={{ fontSize: 17, color: 'var(--ink)' }}>{formatSyp(order.total)}</span>
              </div>
              <div className="info-row">
                <span className="k">طريقة الدفع</span>
                <span className="v flex" style={{ gap: 6 }}>
                  {order.payment_method === 'card' ? <IconCreditCard size={15} /> : <IconCash size={15} />}
                  {order.payment_method_label}
                </span>
              </div>
              {!!order.wallet_paid && <div className="info-row">
                <span className="k">من المحفظة</span><span className="v">{formatSyp(order.wallet_paid)}</span>
              </div>}
              <div className="info-row">
                <span className="k">حالة الدفع</span>
                <span className="v">{order.payment_status_label}</span>
              </div>
            </div>
            <p className="hint" style={{ marginTop: 10 }}>
              الطلبات المقسّمة تُجمَّع في نقطة فرز واحدة وتُرسل في طرد واحد برسوم الشحن الموضحة أعلاه.
            </p>
          </div>

          <div className="card card-pad">
            <h3 style={{ fontSize: 16, marginBottom: 12 }}><IconMapPin size={16} style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: 6 }} /> عنوان التوصيل</h3>
            <div className="small" style={{ lineHeight: 1.95 }}>
              <strong>{order.shipping?.name}</strong>
              <br />
              <span dir="ltr">{order.shipping?.phone}</span>
              <br />
              {order.shipping?.city}{order.shipping?.district ? `، ${order.shipping.district}` : ''}
              <br />
              <span className="muted">{order.shipping?.address}</span>
            </div>
            {order.notes ? (
              <div className="soft-panel mt-12 small">
                <strong>ملاحظات الطلب:</strong> {order.notes}
              </div>
            ) : null}
          </div>

          <div className="card card-pad">
            <h3 style={{ fontSize: 16, marginBottom: 12 }}><IconTruck size={16} style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: 6 }} /> سجل الطلب</h3>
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
              <p className="small muted">سيظهر هنا سجل تحديثات الطلب أولاً بأول.</p>
            )}
          </div>
        </aside>
      </div>

      {/* ------------------------------ Cancel modal ------------------------------ */}
      <Modal
        open={cancelOpen}
        title="إلغاء الطلب"
        onClose={() => { if (!cancelling) setCancelOpen(false); }}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setCancelOpen(false)} disabled={cancelling}>تراجع</button>
            <button type="button" className="btn btn-danger" onClick={() => void doCancel()} disabled={cancelling}>
              {cancelling ? <><span className="spinner spinner-light" style={{ width: 15, height: 15 }} /> جارٍ الإلغاء...</> : 'تأكيد الإلغاء'}
            </button>
          </>
        }
      >
        <p style={{ lineHeight: 1.9 }}>
          سيتم إلغاء الطلب <strong dir="ltr">{order.order_number}</strong> وإعادة القطع إلى المخزون. الإلغاء متاح مجاناً لأن الطلب ما زال «قيد
          التأكيد من الوكالة».
        </p>
        <div className="field mt-12">
          <label className="label" htmlFor="cancel-reason">سبب الإلغاء (اختياري)</label>
          <textarea id="cancel-reason" className="textarea" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="مثال: تغيير الرأي، خطأ في اختيار المقاس..." maxLength={300} />
        </div>
      </Modal>

      {/* ------------------------------ Return modal ------------------------------ */}
      <Modal
        open={Boolean(returnTarget)}
        title="طلب استبدال / إرجاع"
        onClose={() => { if (!returnBusy) setReturnTarget(null); }}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setReturnTarget(null)} disabled={returnBusy}>إلغاء</button>
            <button type="submit" form="return-form" className="btn btn-primary" disabled={returnBusy}>
              {returnBusy ? <><span className="spinner spinner-light" style={{ width: 15, height: 15 }} /> جارٍ الإرسال...</> : 'تقديم الطلب'}
            </button>
          </>
        }
      >
        {targetItem ? (
          <form id="return-form" onSubmit={submitReturn} noValidate>
            {returnError ? (
              <div className="alert alert-error mb-12" role="alert">
                <IconX size={17} style={{ flexShrink: 0, marginTop: 3 }} />
                <span>{returnError}</span>
              </div>
            ) : null}

            <div className="soft-panel mb-16 small">
              <strong>{targetItem.product_name}</strong>
              <br />
              {targetItem.brand_name ? `${targetItem.brand_name} • ` : ''}
              اللون: {targetItem.color} • المقاس الحالي: <strong>{targetItem.size}</strong> • الكمية: {targetItem.quantity}
            </div>

            <div className="field">
              <span className="label">نوع الطلب <span className="req">*</span></span>
              <div className="pay-options">
                <label className={`radio-card ${returnType === 'exchange' ? 'is-active' : ''}`}>
                  <input type="radio" name="return-type" checked={returnType === 'exchange'} onChange={() => setReturnType('exchange')} />
                  <span className="grow">
                    <span className="radio-card-title">استبدال المقاس</span>
                    <span className="radio-card-desc" style={{ display: 'block' }}>تبديل القطعة بمقاس آخر (حسب توفر المقاس لدى الوكالة).</span>
                  </span>
                </label>
                <label className={`radio-card ${returnType === 'return' ? 'is-active' : ''}`}>
                  <input type="radio" name="return-type" checked={returnType === 'return'} onChange={() => setReturnType('return')} />
                  <span className="grow">
                    <span className="radio-card-title">إرجاع القطعة</span>
                    <span className="radio-card-desc" style={{ display: 'block' }}>إرجاع القطعة واسترداد قيمتها وفق سياسة الاستبدال والإرجاع.</span>
                  </span>
                </label>
              </div>
            </div>

            {returnType === 'exchange' ? (
              <div className="field">
                <label className="label" htmlFor="requested-size">المقاس المطلوب <span className="req">*</span></label>
                <div className="flex gap-8 flex-wrap mb-8">
                  {sizeSuggestions
                    .filter((s) => s !== targetItem.size)
                    .map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`size-btn ${requestedSize === s ? 'is-active' : ''}`}
                        style={{ minWidth: 46, height: 40, fontSize: 13 }}
                        onClick={() => setRequestedSize(s)}
                      >
                        {s}
                      </button>
                    ))}
                </div>
                <input
                  id="requested-size"
                  className="input input-sm"
                  value={requestedSize}
                  onChange={(e) => setRequestedSize(e.target.value)}
                  placeholder="أو اكتبي المقاس المطلوب (مثال: M أو 39)"
                  maxLength={30}
                />
              </div>
            ) : null}

            <div className="field">
              <label className="label" htmlFor="return-reason-code">فئة السبب</label>
              <select id="return-reason-code" className="input" value={reasonCode} onChange={(e) => setReasonCode(e.target.value)}>
                {Object.entries(RETURN_REASONS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
              </select>
              <label className="label" htmlFor="return-reason">سبب الطلب <span className="req">*</span></label>
              <textarea
                id="return-reason"
                className="textarea"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={returnType === 'exchange' ? 'مثال: المقاس أصغر من المتوقع، أرغب بمقاس أكبر.' : 'مثال: القطعة لا تناسبني.'}
                maxLength={255}
                required
              />
            </div>

            <p className="hint">
              بعد إرسال الطلب ستراجعه الوكالة وتوافق عليه. عند الموافقة نستلم القطعة الأصلية ثم نرسل البديلة أو نُتم الإرجاع. يمكنك متابعة الحالة من
              «الاستبدال والإرجاع» في حسابك.
            </p>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
