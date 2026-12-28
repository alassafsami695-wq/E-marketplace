'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { formatDate, formatSyp } from '@/lib/format';
import { WALLET_ENTRY_LABELS, type WalletEntry } from '@/lib/types';

type Wallet = { balance: number; entries: WalletEntry[]; last_page: number };

export default function WalletPage() {
  const [data, setData] = useState<Wallet>();
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setError('');
    api<{ data: Wallet }>('/wallet?page=' + page)
      .then((response) => { if (active) setData(response.data); })
      .catch((error: Error) => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [page]);
  return (
    <section className="detail-box">
      <h2>المحفظة</h2>
      {error && <p role="alert">{error}</p>}
      {data ? (
        <>
          <p className="strong">الرصيد المتاح — {formatSyp(data.balance)}</p>
          <h3>الحركات</h3>
          {!data.entries.length && <p className="muted">لا توجد حركات بعد.</p>}
          {data.entries.map((entry) => (
            <div className="info-row" key={entry.id}>
              <span>{WALLET_ENTRY_LABELS[entry.type] || entry.type} · {formatDate(entry.created_at)}</span>
              <strong>{formatSyp(entry.amount_minor / 100)}</strong>
            </div>
          ))}
          {data.last_page > 1 && (
            <div className="flex gap-8 mt-8">
              <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>السابق</button>
              <button className="btn btn-outline btn-sm" disabled={page >= data.last_page} onClick={() => setPage(page + 1)}>التالي</button>
            </div>
          )}
        </>
      ) : !error && <p role="status">جارٍ تحميل المحفظة…</p>}
    </section>
  );
}
