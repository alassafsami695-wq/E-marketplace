'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Commission, Payment } from '@/lib/types';
import { formatDate, formatNumber, formatSyp } from '@/lib/format';
import DashShell from '@/components/DashShell';
import EmptyState from '@/components/EmptyState';
import { CommissionStatusBadge, PaymentStatusBadge } from '@/components/StatusBadge';
import {
  IconCheckCircle, IconClock, IconCoins, IconRefresh, IconStore, IconTruck,
} from '@/components/Icons';

interface PayoutSummary {
  pending: number;
  available: number;
  settled: number;
  payouts_total: number;
  recovery_due: number;
  commission_rate: number;
}

interface PayoutsData {
  summary: PayoutSummary;
  commissions: Commission[];
  payments: Payment[];
}

export default function AgencyPayoutsPage() {
  const [data, setData] = useState<PayoutsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ data: PayoutsData }>('/agency/payouts');
      setData(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل المستحقات');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <DashShell
      role="agency"
      title="المستحقات المالية"
      subtitle="تابعي عمولاتك: المعلّقة، الجاهزة للتسوية، والمسوّاة، مع سجل التحويلات."
      actions={
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()} disabled={loading}>
          <IconRefresh size={15} /> تحديث
        </button>
      }
    >
      {loading && !data ? (
        <div className="card page-loading" style={{ minHeight: 220 }}>
          <span className="spinner" /> جارٍ تحميل المستحقات...
        </div>
      ) : error && !data ? (
        <div className="card">
          <EmptyState
            icon={<IconRefresh size={28} />}
            title="تعذّر تحميل المستحقات"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
          />
        </div>
      ) : data ? (
        <>
          <div className="stat-grid">
            <div className="stat-card featured">
              <span className="stat-icon"><IconCoins size={24} /></span>
              <span className="stat-label">جاهزة للتسوية</span>
              <span className="stat-value">{formatSyp(data.summary.available)}</span>
              <span className="stat-hint">تُحوَّل في دورة التسوية القادمة</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconClock size={22} /></span>
              <span className="stat-label">معلّقة (بانتظار التسليم)</span>
              <span className="stat-value">{formatSyp(data.summary.pending)}</span>
              <span className="stat-hint">تُعتمد تلقائياً بعد تأكيد تسليم الطلب</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconCheckCircle size={22} /></span>
              <span className="stat-label">تمت تسويتها</span>
              <span className="stat-value">{formatSyp(data.summary.settled)}</span>
              <span className="stat-hint">ضمن تحويلات الإدارة</span>
            </div>
            <div className="stat-card">
              <span className="stat-icon"><IconTruck size={22} /></span>
              <span className="stat-label">إجمالي التسويات المسجلة</span>
              <span className="stat-value">{formatSyp(data.summary.payouts_total)}</span>
              <span className="stat-hint">نسبة عمولة المنصة: {formatNumber(data.summary.commission_rate)}%</span>
            </div>
          </div>

          <div className="grid-2-1" style={{ alignItems: 'start' }}>
            <div className="card" style={{ overflow: 'hidden' }}>
              <div className="card-head">
                <h2 className="card-title">سجل العمولات</h2>
                <span className="small muted">{data.commissions.length} سجل</span>
              </div>
              {data.summary.recovery_due > 0 && <p className="small muted">مرتجعات تُخصم من التسوية القادمة — {formatSyp(data.summary.recovery_due)}</p>}
              {data.commissions.length === 0 ? (
                <EmptyState
                  icon={<IconCoins size={26} />}
                  title="لا توجد عمولات بعد"
                  text="عند تأكيد طلب وتخصم قيمته تُسجَّل عمولة المنصة تلقائياً هنا."
                />
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>الطلب</th>
                        <th>قيمة القطع</th>
                        <th>العمولة</th>
                        <th>صافي الوكالة</th>
                        <th>الحالة</th>
                        <th>التاريخ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.commissions.map((c) => (
                        <tr key={c.id}>
                          <td>
                            <span className="strong" dir="ltr">{c.order_number || `#${c.order_id}`}</span>
                            {c.payment_reference ? <div className="cell-sub">تحويل: <span dir="ltr">{c.payment_reference}</span></div> : null}
                          </td>
                          <td className="nowrap">{formatSyp(c.base_amount)}</td>
                          <td className="nowrap small muted">{formatSyp(c.amount)} ({formatNumber(c.rate)}%)</td>
                          <td className="nowrap strong">{formatSyp(c.agency_amount)}</td>
                          <td><CommissionStatusBadge status={c.status} label={c.status_label} /></td>
                          <td className="small muted nowrap">{formatDate(c.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex-col gap-16">
              <div className="card" style={{ overflow: 'hidden' }}>
                <div className="card-head">
                  <h2 className="card-title">التسويات المسجلة</h2>
                  <span className="small muted">{data.payments.length} تحويل</span>
                </div>
                {data.payments.length === 0 ? (
                  <EmptyState
                    icon={<IconStore size={26} />}
                    title="لا توجد تحويلات بعد"
                    text="عند قيام الإدارة بتسوية مستحقاتك سيظهر التحويل هنا مع رقمه المرجعي."
                  />
                ) : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>المرجع</th>
                          <th>المبلغ</th>
                          <th>الطريقة</th>
                          <th>الحالة</th>
                          <th>التاريخ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.payments.map((p) => (
                          <tr key={p.id}>
                            <td>
                              <span className="strong" dir="ltr">{p.reference}</span>
                              {p.notes ? <div className="cell-sub">{p.notes}</div> : null}
                            </td>
                            <td className="nowrap strong">{formatSyp(p.amount)}</td>
                            <td>{p.method_label || p.method}</td>
                            <td><PaymentStatusBadge status={p.status} /></td>
                            <td className="small muted nowrap">{formatDate(p.paid_at || p.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="soft-panel small soft" style={{ lineHeight: 1.95 }}>
                <strong>كيف تُحسب مستحقاتك؟</strong>
                <br />
                عند تأكيد الوكالة لطلب تُسجَّل العمولة بحالة «معلّقة». بعد تسليم الطلب للزبون وتأكيده تتأكد العمولة وتصبح «جاهزة للتسوية». تقوم الإدارة
                بإنشاء تحويل تسوية يشمل العمولات الجاهزة لديك، ثم تتحول حالتها إلى «تمت التسوية».
              </div>
            </div>
          </div>
        </>
      ) : null}
    </DashShell>
  );
}
