'use client';

import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import type { Commission, Meta, Payment, Store } from '@/lib/types';
import { formatDate, formatNumber, formatSyp } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import DashShell from '@/components/DashShell';
import Modal from '@/components/Modal';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import { CommissionStatusBadge, PaymentStatusBadge } from '@/components/StatusBadge';
import {
  IconAlert, IconCheckCircle, IconCoins, IconEye, IconPlus, IconRefresh, IconStore, IconTruck, IconX,
} from '@/components/Icons';

interface FinanceSummary {
  pending_platform: number;
  pending_agency: number;
  confirmed_platform: number;
  available_agency: number;
  settled_platform: number;
  settled_agency: number;
  total_platform_earned: number;
  total_agency_paid: number;
}

const COMMISSION_TABS = [
  { key: '', label: 'الكل' },
  { key: 'pending', label: 'معلّقة' },
  { key: 'confirmed', label: 'جاهزة للتسوية' },
  { key: 'settled', label: 'تمت التسوية' },
  { key: 'cancelled', label: 'ملغاة' },
];

function FinanceInner() {
  const router = useRouter();
  const pathname = usePathname() || '/admin/finance';
  const searchParams = useSearchParams();

  const tab = searchParams.get('tab') === 'payments' ? 'payments' : 'commissions';
  const status = searchParams.get('status') || '';
  const storeId = searchParams.get('store_id') || '';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);
  const { toast } = useToast();

  const [stores, setStores] = useState<Store[]>([]);
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [cMeta, setCMeta] = useState<Meta | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [pMeta, setPMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create settlement modal
  const [createOpen, setCreateOpen] = useState(false);
  const [cStore, setCStore] = useState('');
  const [cMethod, setCMethod] = useState('bank_transfer');
  const [cFrom, setCFrom] = useState('');
  const [cTo, setCTo] = useState('');
  const [cNotes, setCNotes] = useState('');
  const [cError, setCError] = useState('');
  const [cSaving, setCSaving] = useState(false);
  const [cAvailable, setCAvailable] = useState<{ loading: boolean; items: Commission[]; error: string }>({ loading: false, items: [], error: '' });

  // Payment detail
  const [detailId, setDetailId] = useState<number | null>(null);
  const [detail, setDetail] = useState<Payment | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  useEffect(() => {
    api<{ data: Store[] }>('/admin/stores?per_page=50')
      .then((res) => setStores(res.data || []))
      .catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'commissions') {
        const sp = new URLSearchParams();
        sp.set('page', String(page));
        sp.set('per_page', '15');
        if (status) sp.set('status', status);
        if (storeId) sp.set('store_id', storeId);
        const res = await api<{ data: Commission[]; meta: Meta; summary: FinanceSummary }>(`/admin/commissions?${sp.toString()}`);
        setCommissions(res.data || []);
        setCMeta(res.meta || null);
        setSummary(res.summary || null);
      } else {
        const sp = new URLSearchParams();
        sp.set('page', String(page));
        sp.set('per_page', '12');
        if (storeId) sp.set('store_id', storeId);
        const res = await api<{ data: Payment[]; meta: Meta }>(`/admin/payments?${sp.toString()}`);
        setPayments(res.data || []);
        setPMeta(res.meta || null);
        // summary from commissions endpoint (first page not needed) — fetch summary only if not loaded
        if (!summary) {
          const sres = await api<{ summary: FinanceSummary }>('/admin/commissions?per_page=1');
          setSummary(sres.summary || null);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل البيانات المالية');
    } finally {
      setLoading(false);
    }
  }, [tab, status, storeId, page, summary]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, status, storeId, page]);

  const pushWith = (updates: Record<string, string | null>) => {
    const sp = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([k, v]) => {
      if (v === null || v === '') sp.delete(k);
      else sp.set(k, v);
    });
    if (!('page' in updates)) sp.delete('page');
    const qs = sp.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const params: Record<string, string> = {};
  searchParams.forEach((v, k) => {
    params[k] = v;
  });

  /* ------------------------------ Settlement modal ------------------------------ */
  const [recoveryDue, setRecoveryDue] = useState(0);
  const loadAvailable = useCallback(async (sid: string) => {
    setRecoveryDue(0);
    if (!sid) {
      setCAvailable({ loading: false, items: [], error: '' });
      return;
    }
    setCAvailable({ loading: true, items: [], error: '' });
    try {
      const res = await api<{ data: Commission[]; summary: { store_recovery_due: number } }>(`/admin/commissions?payable=1&store_id=${sid}&per_page=50`);
      setRecoveryDue(res.summary.store_recovery_due);
      setCAvailable({ loading: false, items: res.data || [], error: '' });
    } catch (e) {
      setCAvailable({ loading: false, items: [], error: e instanceof Error ? e.message : 'تعذّر حساب المستحقات' });
    }
  }, []);

  const openCreate = () => {
    setCStore('');
    setCMethod('bank_transfer');
    setCFrom('');
    setCTo('');
    setCNotes('');
    setCError('');
    setCAvailable({ loading: false, items: [], error: '' });
    setCreateOpen(true);
  };

  const estimatedGross = useMemo(() => {
    const fromTs = cFrom ? new Date(`${cFrom}T00:00:00`).getTime() : null;
    const toTs = cTo ? new Date(`${cTo}T23:59:59`).getTime() : null;
    return cAvailable.items.reduce((sum, c) => {
      if (fromTs !== null || toTs !== null) {
        const t = c.created_at ? new Date(c.created_at).getTime() : NaN;
        if (Number.isNaN(t)) return sum;
        if (fromTs !== null && t < fromTs) return sum;
        if (toTs !== null && t > toTs) return sum;
      }
      return sum + c.agency_amount;
    }, 0);
  }, [cAvailable.items, cFrom, cTo]);
  const estimatedTotal = Math.round((estimatedGross - recoveryDue) * 100) / 100;

  const submitCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCError('');
    if (!cStore) return setCError('يرجى اختيار الوكالة.');
    if (cFrom && cTo && cTo < cFrom) return setCError('تاريخ النهاية يجب أن يكون بعد تاريخ البداية.');
    setCSaving(true);
    try {
      const res = await api<{ data: Payment; message?: string }>('/admin/payments', {
        method: 'POST',
        body: {
          store_id: Number(cStore),
          method: cMethod,
          period_from: cFrom || null,
          period_to: cTo || null,
          notes: cNotes.trim() || null,
        },
      });
      toast(res.message || 'تم إنشاء التسوية المالية بنجاح');
      setCreateOpen(false);
      await load();
      if (res.data?.id) void openDetail(res.data.id);
    } catch (err) {
      setCError(err instanceof Error ? err.message : 'تعذّر إنشاء التسوية');
    } finally {
      setCSaving(false);
    }
  };

  /* ------------------------------ Payment detail ------------------------------ */
  const openDetail = async (pid: number) => {
    setDetailId(pid);
    setDetail(null);
    setDetailError('');
    setDetailLoading(true);
    try {
      const res = await api<{ data: Payment }>(`/admin/payments/${pid}`);
      setDetail(res.data);
    } catch (e) {
      setDetailError(e instanceof Error ? e.message : 'تعذّر تحميل تفاصيل التحويل');
    } finally {
      setDetailLoading(false);
    }
  };

  const storeName = (id?: number | null) => stores.find((s) => s.id === id)?.name || '—';

  return (
    <DashShell
      role="admin"
      title="العمولات والتسويات المالية"
      subtitle="متابعة عمولات المنصة، مستحقات الوكالات، وإنشاء تحويلات التسوية الدورية."
      actions={
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()} disabled={loading}>
            <IconRefresh size={15} /> تحديث
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
            <IconPlus size={16} /> إنشاء تسوية جديدة
          </button>
        </>
      }
    >
      {/* Summary */}
      {summary ? (
        <div className="stat-grid cols-3">
          <div className="stat-card featured">
            <span className="stat-icon"><IconCoins size={24} /></span>
            <span className="stat-label">أرباح المنصة من العمولات</span>
            <span className="stat-value">{formatSyp(summary.total_platform_earned)}</span>
            <span className="stat-hint">مؤكدة {formatSyp(summary.confirmed_platform)} • مسوّاة {formatSyp(summary.settled_platform)} • معلّقة {formatSyp(summary.pending_platform)}</span>
          </div>
          <div className="stat-card">
            <span className="stat-icon"><IconStore size={22} /></span>
            <span className="stat-label">مستحقات الوكالات الجاهزة</span>
            <span className="stat-value">{formatSyp(summary.available_agency)}</span>
            <span className="stat-hint">معلّقة {formatSyp(summary.pending_agency)} • مسوّاة {formatSyp(summary.settled_agency)}</span>
          </div>
          <div className="stat-card">
            <span className="stat-icon"><IconTruck size={22} /></span>
            <span className="stat-label">إجمالي المحوَّل للوكالات</span>
            <span className="stat-value">{formatSyp(summary.total_agency_paid)}</span>
            <span className="stat-hint">مجموع التسويات المدفوعة</span>
          </div>
        </div>
      ) : null}

      {/* Tabs */}
      <div className="card" style={{ overflow: 'hidden' }}>
        <nav className="tabs" aria-label="أقسام المالية" style={{ paddingTop: 6 }}>
          <button type="button" className={`tab ${tab === 'commissions' ? 'is-active' : ''}`} onClick={() => pushWith({ tab: null, status: null, store_id: null })}>
            سجل العمولات
          </button>
          <button type="button" className={`tab ${tab === 'payments' ? 'is-active' : ''}`} onClick={() => pushWith({ tab: 'payments', status: null })}>
            التسويات والتحويلات
          </button>
        </nav>
      </div>

      {tab === 'commissions' ? (
        <>
          <div className="card card-pad" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="flex gap-8 flex-wrap">
              {COMMISSION_TABS.map((t) => (
                <button key={t.key || 'all'} type="button" className={`chip ${status === t.key ? 'is-active' : ''}`} onClick={() => pushWith({ status: t.key || null })}>
                  {t.label}
                </button>
              ))}
            </div>
            <select className="select select-sm" style={{ maxWidth: 220, marginInlineStart: 'auto' }} value={storeId} onChange={(e) => pushWith({ store_id: e.target.value || null })} aria-label="تصفية حسب الوكالة">
              <option value="">جميع الوكالات</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="card" style={{ overflow: 'hidden' }}>
            {loading && commissions.length === 0 ? (
              <div className="page-loading" style={{ minHeight: 200 }}><span className="spinner" /> جارٍ تحميل العمولات...</div>
            ) : error && commissions.length === 0 ? (
              <EmptyState
                icon={<IconRefresh size={26} />}
                title="تعذّر تحميل العمولات"
                text={error}
                action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
              />
            ) : commissions.length === 0 ? (
              <EmptyState icon={<IconCoins size={28} />} title="لا توجد عمولات مطابقة" text="تظهر العمولات هنا تلقائياً عند تأكيد الوكالات للطلبات." />
            ) : (
              <>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>الطلب</th>
                        <th>الوكالة</th>
                        <th>قيمة القطع (بعد الخصم)</th>
                        <th>النسبة</th>
                        <th>عمولة المنصة</th>
                        <th>صافي الوكالة</th>
                        <th>الحالة</th>
                        <th>التاريخ</th>
                        <th>التحويل</th>
                      </tr>
                    </thead>
                    <tbody>
                      {commissions.map((c) => (
                        <tr key={c.id}>
                          <td><span className="strong" dir="ltr">{c.order_number || `#${c.order_id}`}</span></td>
                          <td>{c.store?.name || storeName(c.store_id)}</td>
                          <td className="nowrap">{formatSyp(c.base_amount)}</td>
                          <td>{formatNumber(c.rate)}%</td>
                          <td className="nowrap strong">{formatSyp(c.amount)}</td>
                          <td className="nowrap">{formatSyp(c.agency_amount)}</td>
                          <td><CommissionStatusBadge status={c.status} label={c.status_label} /></td>
                          <td className="small muted nowrap">{formatDate(c.created_at)}</td>
                          <td className="small">
                            {c.payment_id ? (
                              <button type="button" className="link-btn small" onClick={() => void openDetail(c.payment_id as number)}>
                                <span dir="ltr">{c.payment_reference || `#${c.payment_id}`}</span>
                              </button>
                            ) : (
                              <span className="muted">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div style={{ padding: '4px 16px 16px' }}>
                  <Pagination meta={cMeta} basePath="/admin/finance" params={params} />
                </div>
              </>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="card card-pad" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="small muted">تصفية التسويات حسب الوكالة:</span>
            <select className="select select-sm" style={{ maxWidth: 240 }} value={storeId} onChange={(e) => pushWith({ store_id: e.target.value || null })} aria-label="تصفية حسب الوكالة">
              <option value="">جميع الوكالات</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="card" style={{ overflow: 'hidden' }}>
            {loading && payments.length === 0 ? (
              <div className="page-loading" style={{ minHeight: 200 }}><span className="spinner" /> جارٍ تحميل التسويات...</div>
            ) : error && payments.length === 0 ? (
              <EmptyState
                icon={<IconRefresh size={26} />}
                title="تعذّر تحميل التسويات"
                text={error}
                action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
              />
            ) : payments.length === 0 ? (
              <EmptyState
                icon={<IconTruck size={28} />}
                title="لا توجد تسويات بعد"
                text="عند وجود عمولات مؤكدة جاهزة للتسوية يمكنك إنشاء تحويل للوكالة."
                action={<button type="button" className="btn btn-primary btn-sm" onClick={openCreate}><IconPlus size={16} /> إنشاء تسوية جديدة</button>}
              />
            ) : (
              <>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>المرجع</th>
                        <th>الوكالة</th>
                        <th>المبلغ</th>
                        <th>عدد العمولات</th>
                        <th>الفترة</th>
                        <th>الطريقة</th>
                        <th>الحالة</th>
                        <th>التاريخ</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.map((p) => (
                        <tr key={p.id}>
                          <td><span className="strong" dir="ltr">{p.reference}</span></td>
                          <td>{p.store?.name || storeName(p.store_id)}</td>
                          <td className="nowrap strong">{formatSyp(p.amount)}</td>
                          <td>{p.commissions_count}</td>
                          <td className="small muted nowrap">
                            {p.period_from || p.period_to ? `${p.period_from ? formatDate(p.period_from) : '—'} ← ${p.period_to ? formatDate(p.period_to) : '—'}` : 'كل الفترات'}
                          </td>
                          <td>{p.method_label || p.method}</td>
                          <td><PaymentStatusBadge status={p.status} /></td>
                          <td className="small muted nowrap">{formatDate(p.paid_at || p.created_at)}</td>
                          <td>
                            <button type="button" className="btn btn-outline btn-xs" onClick={() => void openDetail(p.id)}>
                              <IconEye size={14} /> تفاصيل
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div style={{ padding: '4px 16px 16px' }}>
                  <Pagination meta={pMeta} basePath="/admin/finance" params={params} />
                </div>
              </>
            )}
          </div>

          <div className="soft-panel small soft" style={{ lineHeight: 1.95 }}>
            <strong>دورة التسوية المالية:</strong> عند تأكيد طلب تُسجَّل العمولة «معلّقة» ← بعد تأكيد الاستلام أو انتهاء الفحص والبت في المطالبات تصبح «مؤكدة/جاهزة للتسوية» ← تنشئ الإدارة تسوية
            (تحويل) للوكالة بمبلغ صافي مستحقاتها المؤكدة فيُسجَّل التحويل ويصبح وضع العمولات «تمت التسوية» ويُشعَر حساب الوكالة تلقائياً.
          </div>
        </>
      )}

      {/* Create settlement modal */}
      <Modal
        open={createOpen}
        title="إنشاء تسوية مالية (تحويل مستحقات وكالة)"
        onClose={() => { if (!cSaving) setCreateOpen(false); }}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setCreateOpen(false)} disabled={cSaving}>تراجع</button>
            <button type="submit" form="settlement-form" className="btn btn-primary" disabled={cSaving || !cStore || cAvailable.loading || estimatedGross <= 0 || estimatedTotal < 0}>
              {cSaving ? <><span className="spinner spinner-light" style={{ width: 15, height: 15 }} /> جارٍ إنشاء التسوية...</> : <><IconCheckCircle size={16} /> تسجيل التسوية المحلية {estimatedTotal > 0 ? formatSyp(estimatedTotal) : ''}</>}
            </button>
          </>
        }
      >
        <form id="settlement-form" onSubmit={submitCreate} noValidate className="flex-col gap-12">
          {cError ? (
            <div className="alert alert-error" role="alert">
              <IconAlert size={17} style={{ flexShrink: 0, marginTop: 3 }} />
              <span>{cError}</span>
            </div>
          ) : null}
          <div className="form-grid">
            <div className="field span-2" style={{ margin: 0 }}>
              <label className="label" htmlFor="st-store">الوكالة <span className="req">*</span></label>
              <select
                id="st-store"
                className="select"
                value={cStore}
                onChange={(e) => { setCStore(e.target.value); void loadAvailable(e.target.value); }}
                required
              >
                <option value="">— اختاري الوكالة —</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} — عمولة {formatNumber(s.commission_rate)}%</option>
                ))}
              </select>
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="st-method">طريقة التحويل</label>
              <select id="st-method" className="select" value={cMethod} onChange={(e) => setCMethod(e.target.value)}>
                <option value="bank_transfer">تحويل بنكي</option>
                <option value="wallet">محفظة إلكترونية</option>
                <option value="cash">نقداً</option>
              </select>
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="st-from">من تاريخ (اختياري)</label>
              <input id="st-from" type="date" className="input" value={cFrom} onChange={(e) => setCFrom(e.target.value)} />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="st-to">إلى تاريخ (اختياري)</label>
              <input id="st-to" type="date" className="input" value={cTo} onChange={(e) => setCTo(e.target.value)} />
            </div>
            <div className="field span-2" style={{ margin: 0 }}>
              <label className="label" htmlFor="st-notes">ملاحظات (اختياري)</label>
              <input id="st-notes" className="input" value={cNotes} onChange={(e) => setCNotes(e.target.value)} placeholder="مثال: تسوية دفعة شهر ديسمبر — حوالة الراجحي" maxLength={500} />
            </div>
          </div>

          <div className="soft-panel">
            {!cStore ? (
              <span className="small muted">اختاري الوكالة لعرض العمولات المؤكدة الجاهزة للتسوية.</span>
            ) : cAvailable.loading ? (
              <span className="small muted"><span className="spinner" style={{ width: 14, height: 14 }} /> جارٍ حساب المستحقات الجاهزة...</span>
            ) : cAvailable.error ? (
              <span className="small" style={{ color: 'var(--red)' }}>{cAvailable.error}</span>
            ) : cAvailable.items.length === 0 ? (
              <span className="small" style={{ color: 'var(--red)' }}>
                <IconX size={14} style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: 4 }} />
                لا توجد عمولات مؤكدة جاهزة للتسوية لهذه الوكالة حالياً. المستحقات تصبح قابلة للتسوية بعد تأكيد الاستلام أو انتهاء الفحص والبت في المطالبات.
              </span>
            ) : (
              <>
                <div className="flex-between mb-8" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <strong className="small">العمولات المؤكدة الجاهزة (حسب الفترة المحددة)</strong>
                  <span className="badge badge-accent">الإجمالي التقديري: {formatSyp(estimatedTotal)}</span>
                  {recoveryDue > 0 && <span className="small muted">خصم المرتجعات — {formatSyp(recoveryDue)}</span>}
                </div>
                <div className="table-wrap" style={{ maxHeight: 190, overflowY: 'auto' }}>
                  <table className="table">
                    <thead>
                      <tr><th>الطلب</th><th>القيمة</th><th>صافي الوكالة</th><th>تاريخ العمولة</th></tr>
                    </thead>
                    <tbody>
                      {cAvailable.items.map((c) => (
                        <tr key={c.id}>
                          <td className="strong" dir="ltr">{c.order_number || `#${c.order_id}`}</td>
                          <td className="nowrap">{formatSyp(c.base_amount)}</td>
                          <td className="nowrap strong">{formatSyp(c.agency_amount)}</td>
                          <td className="small muted nowrap">{formatDate(c.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
          <p className="hint">
            يحسب الخادم التسوية المحلية من المستحقات المؤهلة خلال الفترة المحددة بعد خصم المرتجعات التي سُدّدت مستحقاتها سابقاً.
          </p>
        </form>
      </Modal>

      {/* Payment detail modal */}
      <Modal
        open={detailId !== null}
        title={detail ? `تفاصيل التسوية ${detail.reference}` : 'تفاصيل التسوية'}
        onClose={() => setDetailId(null)}
        size="lg"
        footer={<button type="button" className="btn btn-outline" onClick={() => setDetailId(null)}>إغلاق</button>}
      >
        {detailLoading ? (
          <div className="page-loading" style={{ minHeight: 160 }}><span className="spinner" /> جارٍ تحميل التفاصيل...</div>
        ) : detailError ? (
          <div className="alert alert-error"><IconAlert size={17} style={{ flexShrink: 0, marginTop: 3 }} /><span>{detailError}</span></div>
        ) : detail ? (
          <div className="flex-col gap-12">
            <div className="flex gap-8 flex-wrap" style={{ alignItems: 'center' }}>
              <PaymentStatusBadge status={detail.status} />
              <span className="badge badge-muted">{detail.method_label || detail.method}</span>
              <span className="small muted">بتاريخ {formatDate(detail.paid_at || detail.created_at, true)}</span>
            </div>
            <div className="info-list">
              <div className="info-row"><span className="k">الوكالة</span><span className="v">{detail.store?.name || storeName(detail.store_id)}</span></div>
              <div className="info-row"><span className="k">المبلغ المحوَّل</span><span className="v strong">{formatSyp(detail.amount)}</span></div>
              <div className="info-row"><span className="k">عدد العمولات</span><span className="v">{detail.commissions_count}</span></div>
              <div className="info-row"><span className="k">الفترة</span><span className="v">{detail.period_from || detail.period_to ? `${detail.period_from ? formatDate(detail.period_from) : '—'} ← ${detail.period_to ? formatDate(detail.period_to) : '—'}` : 'كل الفترات'}</span></div>
              {detail.notes ? <div className="info-row"><span className="k">ملاحظات</span><span className="v">{detail.notes}</span></div> : null}
            </div>
            {detail.commissions && detail.commissions.length > 0 ? (
              <div className="table-wrap" style={{ maxHeight: 260, overflowY: 'auto' }}>
                <table className="table">
                  <thead>
                    <tr><th>الطلب</th><th>قيمة القطع</th><th>النسبة</th><th>عمولة المنصة</th><th>صافي الوكالة</th><th>الحالة</th></tr>
                  </thead>
                  <tbody>
                    {detail.commissions.map((c) => (
                      <tr key={c.id}>
                        <td className="strong" dir="ltr">{c.order_number || `#${c.order_id}`}</td>
                        <td className="nowrap">{formatSyp(c.base_amount)}</td>
                        <td>{formatNumber(c.rate)}%</td>
                        <td className="nowrap">{formatSyp(c.amount)}</td>
                        <td className="nowrap strong">{formatSyp(c.agency_amount)}</td>
                        <td><CommissionStatusBadge status={c.status} label={c.status_label} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </DashShell>
  );
}

export default function AdminFinancePage() {
  return (
    <Suspense fallback={<div className="container page-loading" style={{ minHeight: '50vh' }}><span className="spinner" /> جارٍ التحميل...</div>}>
      <FinanceInner />
    </Suspense>
  );
}
