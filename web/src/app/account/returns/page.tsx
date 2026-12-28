'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import type { ReturnRequest } from '@/lib/types';
import EmptyState from '@/components/EmptyState';
import ReturnCard from '@/components/ReturnCard';
import { IconRefresh, IconReturn } from '@/components/Icons';

const FILTERS = [
  { key: 'all', label: 'الكل' },
  { key: 'open', label: 'قيد المتابعة' },
  { key: 'completed', label: 'مكتملة' },
  { key: 'rejected', label: 'مرفوضة / ملغاة' },
];

export default function AccountReturnsPage() {
  const [items, setItems] = useState<ReturnRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ data: ReturnRequest[] }>('/returns');
      setItems(res.data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل طلبات الاستبدال والإرجاع');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: items.length, open: 0, completed: 0, rejected: 0 };
    items.forEach((r) => {
      if (['requested', 'approved', 'received'].includes(r.status)) c.open += 1;
      else if (r.status === 'completed') c.completed += 1;
      else if (['rejected', 'cancelled'].includes(r.status)) c.rejected += 1;
    });
    return c;
  }, [items]);

  const filtered = useMemo(() => {
    if (filter === 'all') return items;
    if (filter === 'open') return items.filter((r) => ['requested', 'approved', 'received'].includes(r.status));
    if (filter === 'completed') return items.filter((r) => r.status === 'completed');
    return items.filter((r) => ['rejected', 'cancelled'].includes(r.status));
  }, [items, filter]);

  return (
    <div className="flex-col gap-16">
      <div className="flex-between" style={{ flexWrap: 'wrap' }}>
        <div>
          <h2 className="dash-section-title" style={{ margin: 0 }}>الاستبدال والإرجاع</h2>
          <p className="small muted" style={{ marginTop: 4 }}>
            تابعي طلبات استبدال المقاس أو الإرجاع — يمكن تقديم طلب جديد من صفحة أي طلب «تم التسليم» في «طلباتي».
          </p>
        </div>
        <div className="flex gap-8">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()}>
            <IconRefresh size={15} /> تحديث
          </button>
          <Link href="/account/orders" className="btn btn-outline btn-sm">الذهاب إلى طلباتي</Link>
        </div>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        <nav className="tabs" aria-label="تصفية الطلبات" style={{ paddingTop: 6 }}>
          {FILTERS.map((f) => (
            <button key={f.key} type="button" className={`tab ${filter === f.key ? 'is-active' : ''}`} onClick={() => setFilter(f.key)}>
              {f.label} <span className="tab-count">{counts[f.key]}</span>
            </button>
          ))}
        </nav>
      </div>

      {loading ? (
        <div className="card page-loading" style={{ minHeight: 180 }}>
          <span className="spinner" /> جارٍ تحميل الطلبات...
        </div>
      ) : error ? (
        <div className="card">
          <EmptyState
            icon={<IconRefresh size={26} />}
            title="تعذّر تحميل البيانات"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<IconReturn size={28} />}
            title={items.length === 0 ? 'لا توجد طلبات استبدال أو إرجاع' : 'لا توجد طلبات في هذا التصنيف'}
            text={
              items.length === 0
                ? 'بعد استلام طلبك يمكنك طلب استبدال المقاس أو الإرجاع خلال 3 أيام من صفحة الطلب بخطوات بسيطة.'
                : 'جرّبي اختيار تصنيف آخر من الأعلى.'
            }
            action={<Link href="/account/orders" className="btn btn-primary btn-sm">تصفّح طلباتي</Link>}
          />
        </div>
      ) : (
        <div className="flex-col gap-12">
          {filtered.map((r) => (
            <ReturnCard
              key={r.id}
              item={r}
              showStore
              showOrderLink={r.customer_order_number ? `/account/orders/${r.customer_order_number}` : null}
            />
          ))}
        </div>
      )}

      <div className="soft-panel small soft" style={{ lineHeight: 1.95 }}>
        <strong>سياسة الاستبدال والإرجاع:</strong> يمكن طلب استبدال المقاس أو الإرجاع خلال 3 أيام من استلام الطلب بشرط أن تكون القطعة بحالتها
        الأصلية وبكامل ملصقاتها. تُراجع الوكالة الطلب وتوافق عليه، ثم نستلم القطعة ونرسل البديلة في نفس الطرد.
      </div>
    </div>
  );
}
