'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { DISPUTE_STATUS, type Dispute, type PageItems } from '@/lib/types';

export default function DisputeQueue({ admin = false }: { admin?: boolean }) {
  const [data, setData] = useState<PageItems<Dispute>>();
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const path = admin ? '/admin/disputes' : '/agency/disputes';
  const load = useCallback(async () => {
    try {
      const response = await api<{ data: PageItems<Dispute> }>(path + '?page=' + page);
      setData(response.data);
    } catch (error) {
      setError((error as Error).message);
    }
  }, [path, page]);
  useEffect(() => { void load(); }, [load]);

  async function update(dispute: Dispute, form: FormData) {
    const note = String(form.get('note') || '').trim();
    if (!note) return;
    setBusy(true);
    setError('');
    try {
      await api(path + '/' + dispute.id + (admin ? '/resolve' : '/respond'), {
        method: 'POST',
        body: admin ? { outcome: form.get('outcome'), note } : { response: note },
      });
      await load();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex-col gap-12">
      <h2>النزاعات</h2>
      {error && <p role="alert">{error}</p>}
      {data?.items.length === 0 && <p className="muted">لا توجد نزاعات.</p>}
      {data?.items.map((dispute) => (
        <article key={dispute.id} className="detail-box">
          <h3>{dispute.order?.order_number} · {DISPUTE_STATUS[dispute.status]}</h3>
          <p>{dispute.reason}</p>
          {dispute.seller_response && <p>رد الوكالة — {dispute.seller_response}</p>}
          {dispute.resolution_note && <p>قرار الإدارة — {dispute.resolution_note}</p>}
          {dispute.status === 'open' && (
            <form className="flex-col gap-8" onSubmit={(event) => { event.preventDefault(); void update(dispute, new FormData(event.currentTarget)); }}>
              {admin && <label>القرار <select name="outcome" className="input"><option value="released">اعتماد مستحقات الوكالة</option><option value="refunded">رد مبلغ طلب الوكالة إلى محفظة المشتري</option></select></label>}
              <label>{admin ? 'مبررات القرار' : 'رد الوكالة'}<textarea required name="note" className="input" maxLength={1000} defaultValue={admin ? '' : dispute.seller_response || ''} /></label>
              <button className="btn btn-primary btn-sm" disabled={busy}>{admin ? 'اعتماد القرار' : 'إرسال الرد'}</button>
            </form>
          )}
        </article>
      ))}
      {data && data.last_page > 1 && (
        <div className="flex gap-8">
          <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>السابق</button>
          <button className="btn btn-outline btn-sm" disabled={page >= data.last_page} onClick={() => setPage(page + 1)}>التالي</button>
        </div>
      )}
    </section>
  );
}
