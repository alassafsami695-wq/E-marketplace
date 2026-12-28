import Link from 'next/link';
import type { Order, OrderItem } from '@/lib/types';
import { formatDate, formatSyp } from '@/lib/format';
import { OrderStatusBadge } from '@/components/StatusBadge';
import OrderTimeline from '@/components/OrderTimeline';
import { IconArrowLeft, IconLayers } from '@/components/Icons';

export function orderItemsOf(order: Order): OrderItem[] {
  if (order.children && order.children.length > 0) {
    return order.children.flatMap((c) => c.items || []);
  }
  return order.items || [];
}

export function orderStoresOf(order: Order): string[] {
  if (order.children && order.children.length > 0) {
    return order.children.map((c) => c.store?.name || 'وكالة').filter(Boolean);
  }
  return order.store?.name ? [order.store.name] : [];
}

/** بطاقة طلب مختصرة لصفحة «طلباتي» والنظرة العامة */
export default function CustomerOrderCard({ order }: { order: Order }) {
  const items = orderItemsOf(order);
  const stores = Array.from(new Set(orderStoresOf(order)));
  const shown = items.slice(0, 4);

  return (
    <article className="card" style={{ overflow: 'hidden' }}>
      <div className="card-head" style={{ flexWrap: 'wrap' }}>
        <div className="flex gap-12 flex-wrap">
          <Link href={`/account/orders/${order.order_number}`} className="strong" dir="ltr" style={{ fontSize: 15.5 }}>
            {order.order_number}
          </Link>
          <OrderStatusBadge status={order.status} label={order.status_label} />
          {order.is_split ? (
            <span className="badge badge-accent">
              <IconLayers size={13} /> طلب مقسّم — {order.children?.length || 0} وكالات
            </span>
          ) : stores.length > 0 ? (
            <span className="badge badge-muted">{stores[0]}</span>
          ) : null}
        </div>
        <span className="small muted">{formatDate(order.placed_at || order.created_at, true)}</span>
      </div>

      <div className="card-body">
        <div className="flex-col gap-12">
          {shown.map((item) => (
            <div key={item.id} className="flex gap-12">
              <div className="table-thumb">
                {item.image ? <img src={item.image} alt={item.product_name} /> : null}
              </div>
              <div className="grow">
                <Link href={`/product/${item.product_slug}`} className="strong" style={{ fontSize: 14 }}>{item.product_name}</Link>
                <div className="small muted">
                  {item.brand_name ? `${item.brand_name} • ` : ''}
                  {item.color} • {item.size} • الكمية {item.quantity}
                </div>
              </div>
              <div className="nowrap small strong">{formatSyp(item.line_total)}</div>
            </div>
          ))}
          {items.length > shown.length ? (
            <span className="small muted">+ {items.length - shown.length} قطعة أخرى</span>
          ) : null}
        </div>

        <div className="mt-16" style={{ paddingTop: 14, borderTop: '1px dashed var(--line)' }}>
          <OrderTimeline steps={order.steps} status={order.status} />
        </div>

        <div className="flex-between mt-16" style={{ flexWrap: 'wrap' }}>
          <div>
            <span className="small muted">إجمالي الطلب: </span>
            <strong style={{ fontSize: 16 }}>{formatSyp(order.total)}</strong>
            <span className="small muted"> • {order.payment_method_label}</span>
          </div>
          <Link href={`/account/orders/${order.order_number}`} className="btn btn-outline btn-sm">
            تتبّع الطلب
            <IconArrowLeft size={15} />
          </Link>
        </div>
      </div>
    </article>
  );
}
