'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { DISPUTE_STATUS, type Order } from '@/lib/types';
import { formatDate } from '@/lib/format';

export default function OrderProtection({ order, refresh }: { order: Order; refresh: () => Promise<void> }) {
  const [opening, setOpening] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!order.inspection_ends_at) return null;

  const open = Date.parse(order.inspection_ends_at) > Date.now() && !order.buyer_accepted_at && !order.dispute;
  async function submit(action: 'accept-delivery' | 'disputes') {
    setBusy(true);
    setError('');
    try {
      await api('/orders/' + order.id + '/' + action, { method: 'POST', body: action === 'disputes' ? { reason } : {} });
      setOpening(false);
      await refresh();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="detail-box mt-12">
      <h3>حماية الطلب</h3>
      {order.dispute ? (
        <>
          <p>{DISPUTE_STATUS[order.dispute.status]}</p>
          <p>{order.dispute.reason}</p>
          {order.dispute.seller_response && <p>رد الوكالة — {order.dispute.seller_response}</p>}
          {order.dispute.resolution_note && <p>قرار الإدارة — {order.dispute.resolution_note}</p>}
        </>
      ) : <p>{order.buyer_accepted_at ? 'تم تأكيد الاستلام.' : open ? 'تنتهي فترة الفحص في ' + formatDate(order.inspection_ends_at, true) : 'انتهت فترة الفحص.'}</p>}
      {open && (
        <div className="flex gap-8 flex-wrap">
          <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => {
            if (window.confirm('هل تؤكد الاستلام وتوافق على إنهاء فترة فحص الطلب؟')) void submit('accept-delivery');
          }}>تأكيد الاستلام</button>
          <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => setOpening(!opening)}>فتح نزاع</button>
        </div>
      )}
      {opening && open && (
        <form className="mt-8 flex-col gap-8" onSubmit={(event) => { event.preventDefault(); void submit('disputes'); }}>
          <label>سبب النزاع <textarea className="input" required maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
          <button className="btn btn-primary btn-sm" disabled={busy}>إرسال النزاع</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
