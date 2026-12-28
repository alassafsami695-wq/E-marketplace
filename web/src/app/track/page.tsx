'use client';

import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { formatSyp, formatDate, ORDER_STATUS } from '@/lib/format';
import type { Order } from '@/lib/types';

export default function TrackPage() {
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<Order | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(''); setOrder(null);
    try {
      const res = await api<{ data: Order }>('/orders/track', { method: 'POST', body: { order_number: orderNumber.trim(), phone: phone.trim() }, auth: false });
      setOrder(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تتبع الطلب.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container section" style={{ maxWidth: 860 }}>
      <div className="section-head">
        <div>
          <span className="eyebrow">متابعة الطلب</span>
          <h1 className="section-title">تتبّع طلبك</h1>
          <p className="muted">أدخل رقم الطلب ورقم الهاتف المستخدم عند الشراء.</p>
        </div>
      </div>

      <form onSubmit={submit} className="card" style={{ padding: 20, display: 'grid', gap: 12 }}>
        <label className="label" htmlFor="track-order">رقم الطلب</label>
        <input id="track-order" className="input" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} placeholder="مثال: FS-..." required />
        <label className="label" htmlFor="track-phone">رقم الهاتف</label>
        <input id="track-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xxxxxxxx" required />
        {error ? <div className="error-text" role="alert">{error}</div> : null}
        <button className="btn btn-primary" disabled={loading}>{loading ? 'جارٍ البحث...' : 'تتبّع الطلب'}</button>
      </form>

      {order && (
        <div className="card" style={{ padding: 20, marginTop: 16 }}>
          <div className="flex items-center justify-between gap-12" style={{ flexWrap: 'wrap' }}>
            <div>
              <div className="small muted">رقم الطلب</div>
              <div style={{ fontWeight: 800, fontSize: 20 }}>{order.order_number}</div>
            </div>
            <div style={{ textAlign: 'left' }}>
              <div className="small muted">الحالة</div>
              <div style={{ fontWeight: 800 }}>{ORDER_STATUS[order.status]?.label || order.status_label || order.status}</div>
            </div>
          </div>
          <div className="info-list" style={{ marginTop: 14 }}>
            <div className="info-row"><span className="k">التاريخ</span><span className="v">{formatDate(order.placed_at || order.created_at || undefined, true)}</span></div>
            <div className="info-row"><span className="k">الإجمالي</span><span className="v">{formatSyp(order.total)}</span></div>
            <div className="info-row"><span className="k">المدينة</span><span className="v">{order.shipping?.city || '—'}</span></div>
          </div>
          <div style={{ marginTop: 16, display: 'grid', gap: 10 }}>
            {(order.steps || []).map((s) => (
              <div key={s.key} className="flex items-center gap-10">
                <span style={{ width: 10, height: 10, borderRadius: 99, background: s.reached ? 'var(--accent)' : '#d7cdc2', display: 'inline-block' }} />
                <span style={{ fontWeight: s.reached ? 700 : 500, color: s.reached ? 'var(--ink)' : 'var(--muted)' }}>{s.label}</span>
                <span className="small muted">{formatDate(s.at || undefined, true)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
