import type { ReactNode } from 'react';
import Link from 'next/link';
import type { ReturnRequest } from '@/lib/types';
import { RETURN_STATUS, formatDate, formatSyp } from '@/lib/format';
import { ReturnStatusBadge } from '@/components/StatusBadge';

/** بطاقة طلب استبدال/إرجاع — مشتركة بين حساب الزبون ولوحة الوكالة ولوحة الإدارة */
export default function ReturnCard({
  item,
  actions,
  showCustomer = false,
  showStore = false,
  showOrderLink = null,
}: {
  item: ReturnRequest;
  actions?: ReactNode;
  showCustomer?: boolean;
  showStore?: boolean;
  showOrderLink?: string | null;
}) {
  const img = item.item?.image;
  return (
    <article className="return-card">
      <div className="return-head">
        <div className="flex gap-8 flex-wrap">
          <strong dir="ltr" style={{ fontSize: 14.5 }}>{item.reference}</strong>
          <span className={`badge ${item.type === 'exchange' ? 'badge-accent' : 'badge-blue'}`}>{item.type_label}</span>
          <ReturnStatusBadge status={item.status} label={item.status_label} />
        </div>
        <span className="small muted">{formatDate(item.created_at, true)}</span>
      </div>

      <div className="return-body">
        <div className="table-thumb" style={{ width: 58, height: 76 }}>
          {img ? <img src={img} alt={item.item?.product_name || 'قطعة'} /> : null}
        </div>
        <div className="grow">
          <div className="strong" style={{ fontSize: 14 }}>{item.item?.product_name || 'قطعة'}</div>
          <div className="small muted">
            {item.item?.brand_name ? `${item.item.brand_name} • ` : ''}
            {item.item?.color} • المقاس {item.item?.size} • الكمية {item.item?.quantity ?? 1}
          </div>
          {item.type === 'exchange' && item.requested_size ? (
            <div className="small" style={{ marginTop: 4 }}>
              <span className="muted">المقاس المطلوب: </span>
              <strong>{item.requested_size}</strong>
            </div>
          ) : null}
          <div className="small soft" style={{ marginTop: 6, lineHeight: 1.8 }}>
            <span className="muted">السبب: </span>{item.reason_label ? item.reason_label + ' — ' : ''}{item.reason}
          </div>
          <div className="flex gap-12 flex-wrap mt-8 small muted">
            {showCustomer && item.user ? <span>الزبون: <strong style={{ color: 'var(--ink-soft)' }}>{item.user.name}</strong>{item.user.phone ? ` (${item.user.phone})` : ''}</span> : null}
            {showStore && item.store ? <span>الوكالة: <strong style={{ color: 'var(--ink-soft)' }}>{item.store.name}</strong></span> : null}
            {item.order_number ? (
              <span>
                الطلب:{' '}
                {showOrderLink ? (
                  <Link href={showOrderLink} className="strong" dir="ltr" style={{ color: 'var(--accent)' }}>{item.order_number}</Link>
                ) : (
                  <strong dir="ltr" style={{ color: 'var(--ink-soft)' }}>{item.order_number}</strong>
                )}
              </span>
            ) : null}
          </div>
          {item.inspection_status && <div className="small mt-8">الفحص — {{ pending: 'بانتظار الفحص', passed: 'اجتاز الفحص', failed: 'لم يجتز الفحص' }[item.inspection_status]}</div>}
          {!!item.refund_amount && <div className="small mt-8">المبلغ المعاد إلى المحفظة — {formatSyp(item.refund_amount)}</div>}
          {item.agency_note ? (
            <div className="small mt-8"><span className="muted">ملاحظة الوكالة: </span>{item.agency_note}</div>
          ) : null}
          {item.admin_note ? (
            <div className="small mt-8"><span className="muted">ملاحظة الإدارة: </span>{item.admin_note}</div>
          ) : null}
        </div>
      </div>

      {item.timeline && item.timeline.length > 0 ? (
        <div className="return-timeline-mini">
          {item.timeline.map((t, i) => (
            <div key={`${t.at}-${i}`}>
              <b>{RETURN_STATUS[t.status]?.label || t.status}</b>
              {' — '}
              {t.note}
              <span className="muted"> · {formatDate(t.at, true)}{t.by ? ` · ${t.by}` : ''}</span>
            </div>
          ))}
        </div>
      ) : null}

      {actions ? (
        <div className="flex gap-8 flex-wrap mt-12" style={{ paddingTop: 12, borderTop: '1px dashed var(--line)' }}>
          {actions}
        </div>
      ) : null}
    </article>
  );
}
