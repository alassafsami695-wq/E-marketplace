'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import DisputeQueue from '@/components/DisputeQueue';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { PageItems, Review } from '@/lib/types';

type AuditEvent = { id: number; actor_id: number | null; action: string; subject_id: number; details: string; created_at: string };

export default function AdminProtectionPage() {
  const [tab, setTab] = useState<'disputes' | 'reviews' | 'credits' | 'audit'>('disputes');
  const [reviews, setReviews] = useState<Review[]>([]);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [auditPage, setAuditPage] = useState(1);
  const [lastAuditPage, setLastAuditPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const tabs = { disputes: 'النزاعات', reviews: 'مراجعة التقييمات', credits: 'تعويض المحفظة', audit: 'سجل التدقيق' } as const;

  const load = useCallback(async () => {
    try {
      if (tab === 'reviews') {
        const result = await api<{ data: PageItems<Review> }>('/admin/reviews/pending');
        setReviews(result.data.items);
      }
      if (tab === 'audit') {
        const result = await api<{ data: { data: AuditEvent[]; last_page: number } }>('/admin/audit-events?page=' + auditPage);
        setEvents(result.data.data);
        setLastAuditPage(result.data.last_page);
      }
    } catch (error) {
      setMessage((error as Error).message);
    }
  }, [tab, auditPage]);
  useEffect(() => { void load(); }, [load]);

  async function credit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setMessage('');
    try {
      const result = await api<{ message: string }>('/admin/wallet/credits', {
        method: 'POST', body: Object.fromEntries(new FormData(form)),
      });
      form.reset();
      setMessage(result.message);
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function moderate(id: number, status: 'published' | 'rejected') {
    setBusy(true);
    setMessage('');
    try {
      await api('/admin/reviews/' + id + '/moderate', { method: 'POST', body: { status } });
      await load();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex-col gap-16">
      <h1>الحماية والمراجعة</h1>
      <div className="tabs">
        {(Object.keys(tabs) as (keyof typeof tabs)[]).map((key) => (
          <button key={key} className={'btn btn-sm ' + (tab === key ? 'btn-primary' : 'btn-outline')}
            onClick={() => { setTab(key); setMessage(''); }}>{tabs[key]}</button>
        ))}
      </div>
      {message && <p role="status">{message}</p>}
      {tab === 'disputes' && <DisputeQueue admin />}
      {tab === 'reviews' && (
        <section className="flex-col gap-8">
          {reviews.length === 0 && <p className="muted">لا توجد تقييمات بانتظار المراجعة.</p>}
          {reviews.map((review) => (
            <article className="detail-box" key={review.id}>
              <strong>{review.rating} / 5</strong>
              <p>{review.body}</p>
              <p className="muted">{review.flags}</p>
              <div className="flex gap-8">
                <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => void moderate(review.id, 'published')}>نشر</button>
                <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => void moderate(review.id, 'rejected')}>رفض</button>
              </div>
            </article>
          ))}
        </section>
      )}
      {tab === 'credits' && (
        <form className="detail-box flex-col gap-8" onSubmit={credit}>
          <label>بريد المشتري <input className="input" name="email" type="email" required /></label>
          <label>المبلغ (ل.س) <input className="input" name="amount" type="number" min="0.01" max="1000000" step="0.01" required /></label>
          <label>مرجع التعويض <input className="input" name="reference" maxLength={64} required /></label>
          <label>سبب التعويض <textarea className="input" name="reason" maxLength={250} required /></label>
          <button className="btn btn-primary" disabled={busy}>إضافة الرصيد</button>
        </form>
      )}
      {tab === 'audit' && (
        <section className="flex-col gap-8">
          {events.length === 0 && <p className="muted">لا توجد أحداث.</p>}
          {events.map((event) => (
            <article className="detail-box" key={event.id}>
              <strong dir="ltr">{event.action}</strong>
              <p>المعرّف {event.subject_id} · المنفّذ {event.actor_id ?? 'النظام'} · {formatDate(event.created_at, true)}</p>
              <code dir="ltr" style={{ overflowWrap: 'anywhere' }}>{event.details}</code>
            </article>
          ))}
          <div className="flex gap-8">
            <button className="btn btn-outline btn-sm" disabled={auditPage <= 1} onClick={() => setAuditPage(auditPage - 1)}>السابق</button>
            <button className="btn btn-outline btn-sm" disabled={auditPage >= lastAuditPage} onClick={() => setAuditPage(auditPage + 1)}>التالي</button>
          </div>
        </section>
      )}
    </div>
  );
}
