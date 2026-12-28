import type { ReactNode } from 'react';
import { APPROVAL_STATUS, COMMISSION_STATUS, ORDER_STATUS, PAYMENT_STATUS, RETURN_STATUS, STORE_STATUS } from '@/lib/format';

export function Badge({ tone = 'muted', children, dot = false }: { tone?: string; children: ReactNode; dot?: boolean }) {
  return <span className={`badge badge-${tone} ${dot ? 'badge-dot' : ''}`}>{children}</span>;
}

export function OrderStatusBadge({ status, label }: { status: string; label?: string }) {
  const meta = ORDER_STATUS[status] || { label: label || status, tone: 'muted' };
  return <Badge tone={meta.tone} dot>{label || meta.label}</Badge>;
}

export function ApprovalBadge({ status }: { status: string }) {
  const meta = APPROVAL_STATUS[status] || { label: status, tone: 'muted' };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function CommissionStatusBadge({ status, label }: { status: string; label?: string }) {
  const meta = COMMISSION_STATUS[status] || { label: label || status, tone: 'muted' };
  return <Badge tone={meta.tone}>{label || meta.label}</Badge>;
}

export function ReturnStatusBadge({ status, label }: { status: string; label?: string }) {
  const meta = RETURN_STATUS[status] || { label: label || status, tone: 'muted' };
  return <Badge tone={meta.tone}>{label || meta.label}</Badge>;
}

export function StoreStatusBadge({ status }: { status: string }) {
  const meta = STORE_STATUS[status] || { label: status, tone: 'muted' };
  return <Badge tone={meta.tone} dot>{meta.label}</Badge>;
}

export function PaymentStatusBadge({ status, label }: { status: string; label?: string }) {
  const meta = PAYMENT_STATUS[status] || { label: label || status, tone: 'muted' };
  return <Badge tone={meta.tone}>{label || meta.label}</Badge>;
}
