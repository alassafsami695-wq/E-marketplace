'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { Review, PageItems } from '@/lib/types';

export default function MarketplaceReviews({ slug }: { slug: string }) {
  const { user } = useAuth();
  const [data, setData] = useState<PageItems<Review>>();
  const [page, setPage] = useState(1);
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const path = '/products/' + encodeURIComponent(slug) + '/reviews';

  useEffect(() => {
    let active = true;
    api<{ data: PageItems<Review> }>(path + '?page=' + page, { auth: false })
      .then((response) => { if (active) setData(response.data); })
      .catch((error: Error) => { if (active) setMessage(error.message); });
    return () => { active = false; };
  }, [path, page]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const response = await api<{ message: string }> (path, { method: 'POST', body: { rating, body } });
      setMessage(response.message);
      setBody('');
      const fresh = await api<{ data: PageItems<Review> }>(path, { auth: false });
      setPage(1);
      setData(fresh.data);
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section">
      <h2 className="section-title">تقييمات المشترين</h2>
      {data?.items.length === 0 && <p className="muted">لا توجد تقييمات منشورة.</p>}
      {data?.items.map((review) => <article className="detail-box mt-8" key={review.id}><strong>{review.rating} / 5</strong><p>{review.body}</p></article>)}
      {data && data.last_page > 1 && (
        <div className="flex gap-8 mt-8">
          <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>السابق</button>
          <button className="btn btn-outline btn-sm" disabled={page >= data.last_page} onClick={() => setPage(page + 1)}>التالي</button>
        </div>
      )}
      {user?.role === 'customer' && (
        <form className="detail-box mt-12 flex-col gap-8" onSubmit={submit}>
          <label>التقييم <select className="input" value={rating} onChange={(e) => setRating(Number(e.target.value))}>
            {[5, 4, 3, 2, 1].map((score) => <option key={score} value={score}>{score} / 5</option>)}
          </select></label>
          <label>تجربتك مع القطعة <textarea className="input" required minLength={5} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} /></label>
          <button className="btn btn-primary" disabled={busy}>إرسال التقييم</button>
        </form>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
