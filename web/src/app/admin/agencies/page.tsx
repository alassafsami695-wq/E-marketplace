'use client';

import { Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import type { Commission, Meta, Payment, Store } from '@/lib/types';
import { formatDate, formatNumber, formatSyp } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import DashShell from '@/components/DashShell';
import Modal from '@/components/Modal';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import { CommissionStatusBadge, PaymentStatusBadge, StoreStatusBadge } from '@/components/StatusBadge';
import {
  IconAlert, IconCheckCircle, IconCoins, IconEdit, IconEye, IconPlus, IconRefresh, IconSearch, IconStore, IconX,
} from '@/components/Icons';

interface AgencyForm {
  name: string;
  owner_name: string;
  email: string;
  phone: string;
  password: string;
  city: string;
  address: string;
  contact_name: string;
  description: string;
  commission_rate: string;
  status: 'pending' | 'active' | 'suspended';
}

const EMPTY_FORM: AgencyForm = {
  name: '', owner_name: '', email: '', phone: '', password: '', city: '', address: '', contact_name: '', description: '', commission_rate: '10', status: 'active',
};

interface StoreDetail {
  store: Store;
  stats: {
    sales_total: number;
    orders_total: number;
    orders_delivered: number;
    orders_pending: number;
    products_approved: number;
    commission_pending: number;
    commission_available: number;
    commission_settled: number;
    payouts_total: number;
  };
  commissions: Commission[];
  payments: Payment[];
}

function AgenciesInner() {
  const router = useRouter();
  const pathname = usePathname() || '/admin/agencies';
  const searchParams = useSearchParams();
  const q = searchParams.get('q') || '';
  const status = searchParams.get('status') || '';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);
  const { toast } = useToast();

  const [stores, setStores] = useState<Store[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [qInput, setQInput] = useState(q);

  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<AgencyForm>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [detailId, setDetailId] = useState<number | null>(null);
  const [detail, setDetail] = useState<StoreDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    setQInput(q);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const sp = new URLSearchParams();
      sp.set('page', String(page));
      sp.set('per_page', '12');
      if (q) sp.set('q', q);
      if (status) sp.set('status', status);
      const res = await api<{ data: Store[]; meta: Meta }>(`/admin/stores?${sp.toString()}`);
      setStores(res.data || []);
      setMeta(res.meta || null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل الوكالات');
    } finally {
      setLoading(false);
    }
  }, [page, q, status]);

  useEffect(() => {
    void load();
  }, [load]);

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

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    pushWith({ q: qInput.trim() || null });
  };

  /* ------------------------------ Create / edit ------------------------------ */
  const openCreate = () => {
    setEditId(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (s: Store) => {
    setEditId(s.id);
    setForm({
      name: s.name || '',
      owner_name: s.user?.name || s.contact_name || '',
      email: s.user?.email || s.email || '',
      phone: s.phone || s.user?.phone || '',
      password: '',
      city: s.city || '',
      address: s.address || '',
      contact_name: s.contact_name || '',
      description: s.description || '',
      commission_rate: String(s.commission_rate ?? 10),
      status: s.status || 'active',
    });
    setFormError('');
    setFormOpen(true);
  };

  const setField = <K extends keyof AgencyForm>(key: K, value: AgencyForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const submitForm = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) return setFormError('اسم الوكالة مطلوب.');
    if (!form.owner_name.trim()) return setFormError('اسم المالكة مطلوب.');
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return setFormError('يرجى إدخال بريد إلكتروني صحيح.');
    if (!editId && form.password.length < 8) return setFormError('كلمة المرور مطلوبة (8 أحرف على الأقل).');
    if (editId && form.password && form.password.length < 8) return setFormError('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.');
    const rate = Number(form.commission_rate);
    if (Number.isNaN(rate) || rate < 0 || rate > 100) return setFormError('نسبة العمولة يجب أن تكون بين 0 و 100.');

    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      owner_name: form.owner_name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || null,
      city: form.city.trim() || null,
      address: form.address.trim() || null,
      contact_name: form.contact_name.trim() || null,
      description: form.description.trim() || null,
      commission_rate: rate,
      status: form.status,
    };
    if (form.password) payload.password = form.password;

    setSaving(true);
    try {
      const res = editId
        ? await api<{ data: Store; message?: string }>(`/admin/stores/${editId}`, { method: 'PUT', body: payload })
        : await api<{ data: Store; message?: string }>('/admin/stores', { method: 'POST', body: payload });
      toast(res.message || (editId ? 'تم تحديث بيانات الوكالة' : 'تم إنشاء الوكالة بنجاح'));
      setFormOpen(false);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذّر حفظ بيانات الوكالة';
      setFormError(msg);
    } finally {
      setSaving(false);
    }
  };

  /* ------------------------------ Status / detail ------------------------------ */
  const changeStatus = async (s: Store, next: 'active' | 'suspended' | 'pending') => {
    const label = next === 'active' ? 'تفعيل' : next === 'suspended' ? 'إيقاف' : 'تعليق';
    if (!window.confirm(`هل تريد ${label} حساب وكالة «${s.name}»؟`)) return;
    setBusy(`status-${s.id}`);
    try {
      const res = await api<{ message?: string }>(`/admin/stores/${s.id}/status`, { method: 'PATCH', body: { status: next } });
      toast(res.message || 'تم تحديث حالة الوكالة');
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر تحديث الحالة', 'error');
    } finally {
      setBusy(null);
    }
  };

  const openDetail = async (s: Store) => {
    setDetailId(s.id);
    setDetail(null);
    setDetailError('');
    setDetailLoading(true);
    try {
      const res = await api<{ data: StoreDetail }>(`/admin/stores/${s.id}`);
      setDetail(res.data);
    } catch (e) {
      setDetailError(e instanceof Error ? e.message : 'تعذّر تحميل تفاصيل الوكالة');
    } finally {
      setDetailLoading(false);
    }
  };

  const params: Record<string, string> = {};
  searchParams.forEach((v, k) => {
    params[k] = v;
  });

  return (
    <DashShell
      role="admin"
      title="الوكالات"
      subtitle="إدارة حسابات الوكالات: بيانات الدخول، نسب العمولة، الحالة، والمستحقات."
      actions={
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()} disabled={loading}>
            <IconRefresh size={15} /> تحديث
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
            <IconPlus size={16} /> إضافة وكالة
          </button>
        </>
      }
    >
      <form onSubmit={submitSearch} className="card card-pad" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="input-group grow" style={{ minWidth: 240, maxWidth: 440 }}>
          <input type="search" className="input input-sm" placeholder="ابحث باسم الوكالة، المدينة أو الهاتف..." value={qInput} onChange={(e) => setQInput(e.target.value)} aria-label="بحث في الوكالات" />
          <button type="submit" className="btn btn-dark btn-sm" aria-label="بحث"><IconSearch size={16} /></button>
        </div>
        <div className="flex gap-8 flex-wrap">
          {[
            { key: '', label: 'الكل' },
            { key: 'active', label: 'نشطة' },
            { key: 'pending', label: 'قيد التفعيل' },
            { key: 'suspended', label: 'موقوفة' },
          ].map((f) => (
            <button key={f.key || 'all'} type="button" className={`chip ${status === f.key ? 'is-active' : ''}`} onClick={() => pushWith({ status: f.key || null })}>
              {f.label}
            </button>
          ))}
        </div>
        {q ? (
          <button type="button" className="link-btn small" onClick={() => { setQInput(''); pushWith({ q: null }); }}>مسح البحث</button>
        ) : null}
      </form>

      <div className="card" style={{ overflow: 'hidden' }}>
        {loading && stores.length === 0 ? (
          <div className="page-loading" style={{ minHeight: 200 }}><span className="spinner" /> جارٍ تحميل الوكالات...</div>
        ) : error && stores.length === 0 ? (
          <EmptyState
            icon={<IconRefresh size={26} />}
            title="تعذّر تحميل الوكالات"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
          />
        ) : stores.length === 0 ? (
          <EmptyState
            icon={<IconStore size={28} />}
            title="لا توجد وكالات"
            text="أضف أول وكالة لتبدأ بعرض منتجاتها على المنصة."
            action={<button type="button" className="btn btn-primary btn-sm" onClick={openCreate}><IconPlus size={16} /> إضافة وكالة</button>}
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>الوكالة</th>
                    <th>المالكة / الدخول</th>
                    <th>الموقع</th>
                    <th>العمولة</th>
                    <th>المنتجات / الطلبات</th>
                    <th>الحالة</th>
                    <th>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {stores.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <div className="cell-main">{s.name}</div>
                        <div className="cell-sub">أُضيفت {formatDate(s.created_at)}</div>
                      </td>
                      <td>
                        <div className="cell-main">{s.user?.name || s.contact_name || '—'}</div>
                        <div className="cell-sub" dir="ltr" style={{ textAlign: 'right' }}>{s.user?.email || s.email}</div>
                      </td>
                      <td>
                        <div className="cell-main">{s.city || '—'}</div>
                        <div className="cell-sub" dir="ltr" style={{ textAlign: 'right' }}>{s.phone || '—'}</div>
                      </td>
                      <td><span className="badge badge-muted">{formatNumber(s.commission_rate)}%</span></td>
                      <td>
                        <div className="cell-main">{s.products_count ?? 0} منتج</div>
                        <div className="cell-sub">{s.orders_count ?? 0} طلب</div>
                      </td>
                      <td><StoreStatusBadge status={s.status} /></td>
                      <td>
                        <div className="table-actions">
                          <button type="button" className="btn btn-outline btn-xs" onClick={() => void openDetail(s)}>
                            <IconEye size={14} /> تفاصيل
                          </button>
                          <button type="button" className="btn btn-ghost btn-xs" onClick={() => openEdit(s)}>
                            <IconEdit size={14} /> تعديل
                          </button>
                          {s.status === 'active' ? (
                            <button type="button" className="btn btn-ghost btn-xs" style={{ color: 'var(--red)' }} disabled={busy === `status-${s.id}`} onClick={() => void changeStatus(s, 'suspended')}>
                              إيقاف
                            </button>
                          ) : (
                            <button type="button" className="btn btn-ghost btn-xs" style={{ color: 'var(--green)' }} disabled={busy === `status-${s.id}`} onClick={() => void changeStatus(s, 'active')}>
                              {busy === `status-${s.id}` ? <span className="spinner" style={{ width: 12, height: 12 }} /> : <IconCheckCircle size={14} />} تفعيل
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ padding: '4px 16px 16px' }}>
              <Pagination meta={meta} basePath="/admin/agencies" params={params} />
            </div>
          </>
        )}
      </div>

      {/* Create / edit modal */}
      <Modal
        open={formOpen}
        title={editId ? 'تعديل بيانات الوكالة' : 'إضافة وكالة جديدة'}
        onClose={() => { if (!saving) setFormOpen(false); }}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setFormOpen(false)} disabled={saving}>تراجع</button>
            <button type="submit" form="agency-form" className="btn btn-primary" disabled={saving}>
              {saving ? <><span className="spinner spinner-light" style={{ width: 15, height: 15 }} /> جارٍ الحفظ...</> : editId ? 'حفظ التعديلات' : 'إنشاء الوكالة'}
            </button>
          </>
        }
      >
        <form id="agency-form" onSubmit={submitForm} noValidate className="flex-col gap-12">
          {formError ? (
            <div className="alert alert-error" role="alert">
              <IconAlert size={17} style={{ flexShrink: 0, marginTop: 3 }} />
              <span>{formError}</span>
            </div>
          ) : null}
          <div className="form-grid">
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="ag-name">اسم الوكالة <span className="req">*</span></label>
              <input id="ag-name" className="input" value={form.name} onChange={(e) => setField('name', e.target.value)} maxLength={150} required />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="ag-owner">اسم المالكة / المسؤولة <span className="req">*</span></label>
              <input id="ag-owner" className="input" value={form.owner_name} onChange={(e) => setField('owner_name', e.target.value)} maxLength={120} required />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="ag-email">البريد الإلكتروني (اسم الدخول) <span className="req">*</span></label>
              <input id="ag-email" type="email" className="input" dir="ltr" style={{ textAlign: 'right' }} value={form.email} onChange={(e) => setField('email', e.target.value)} maxLength={190} required />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="ag-phone">رقم الجوال</label>
              <input id="ag-phone" className="input" dir="ltr" style={{ textAlign: 'right' }} value={form.phone} onChange={(e) => setField('phone', e.target.value)} placeholder="05xxxxxxxx" maxLength={30} />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="ag-pass">{editId ? 'كلمة مرور جديدة (اختياري)' : 'كلمة المرور'} {!editId ? <span className="req">*</span> : null}</label>
              <input id="ag-pass" type="text" className="input" dir="ltr" style={{ textAlign: 'right' }} value={form.password} onChange={(e) => setField('password', e.target.value)} placeholder={editId ? 'اتركيها فارغة للإبقاء على الحالية' : '8 أحرف على الأقل'} autoComplete="new-password" />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="ag-rate">نسبة عمولة المنصة (%) <span className="req">*</span></label>
              <input id="ag-rate" type="number" min={0} max={100} step="0.5" className="input" value={form.commission_rate} onChange={(e) => setField('commission_rate', e.target.value)} required />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="ag-city">المدينة</label>
              <input id="ag-city" className="input" value={form.city} onChange={(e) => setField('city', e.target.value)} maxLength={80} />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="ag-status">حالة الحساب</label>
              <select id="ag-status" className="select" value={form.status} onChange={(e) => setField('status', e.target.value as AgencyForm['status'])}>
                <option value="active">نشطة — يمكنها الدخول والعمل</option>
                <option value="pending">قيد التفعيل — الحساب معطّل مؤقتاً</option>
                <option value="suspended">موقوفة — الحساب معطّل</option>
              </select>
            </div>
            <div className="field span-2" style={{ margin: 0 }}>
              <label className="label" htmlFor="ag-address">العنوان</label>
              <input id="ag-address" className="input" value={form.address} onChange={(e) => setField('address', e.target.value)} maxLength={255} />
            </div>
            <div className="field span-all" style={{ margin: 0 }}>
              <label className="label" htmlFor="ag-desc">نبذة عن الوكالة</label>
              <textarea id="ag-desc" className="textarea" value={form.description} onChange={(e) => setField('description', e.target.value)} maxLength={2000} style={{ minHeight: 80 }} />
            </div>
          </div>
          <p className="hint">
            {editId
              ? 'عند إيقاف الوكالة يُعطَّل حساب دخولها. لا يمكن إيقاف وكالة لديها طلبات نشطة (غير مُسلَّمة أو ملغاة) — أنهِ طلباتها أولاً.'
              : 'سيُنشأ حساب دخول للمالكة بدور «وكالة» ويمكنها الدخول إلى لوحة تحكم الوكالة مباشرةً.'}
          </p>
        </form>
      </Modal>

      {/* Detail modal */}
      <Modal
        open={detailId !== null}
        title={detail ? `تفاصيل وكالة: ${detail.store.name}` : 'تفاصيل الوكالة'}
        onClose={() => setDetailId(null)}
        size="lg"
        footer={<button type="button" className="btn btn-outline" onClick={() => setDetailId(null)}>إغلاق</button>}
      >
        {detailLoading ? (
          <div className="page-loading" style={{ minHeight: 160 }}><span className="spinner" /> جارٍ تحميل التفاصيل...</div>
        ) : detailError ? (
          <div className="alert alert-error"><IconAlert size={17} style={{ flexShrink: 0, marginTop: 3 }} /><span>{detailError}</span></div>
        ) : detail ? (
          <div className="flex-col gap-16">
            <div className="flex gap-8 flex-wrap" style={{ alignItems: 'center' }}>
              <StoreStatusBadge status={detail.store.status} />
              <span className="badge badge-muted"><IconCoins size={13} /> عمولة {formatNumber(detail.store.commission_rate)}%</span>
              {detail.store.city ? <span className="small muted">{detail.store.city}</span> : null}
              {detail.store.phone ? <span className="small muted" dir="ltr">{detail.store.phone}</span> : null}
              {detail.store.user?.email ? <span className="small muted" dir="ltr">{detail.store.user.email}</span> : null}
            </div>

            <div className="stat-grid cols-3" style={{ margin: 0 }}>
              <div className="stat-card">
                <span className="stat-label">إجمالي المبيعات</span>
                <span className="stat-value" style={{ fontSize: 20 }}>{formatSyp(detail.stats.sales_total)}</span>
                <span className="stat-hint">{detail.stats.orders_total} طلب • {detail.stats.orders_delivered} مُسلَّم • {detail.stats.orders_pending} قيد التأكيد</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">مستحقات الوكالة</span>
                <span className="stat-value" style={{ fontSize: 20 }}>{formatSyp(detail.stats.commission_available)}</span>
                <span className="stat-hint">جاهزة للتسوية • معلّقة {formatSyp(detail.stats.commission_pending)} • مسوّاة {formatSyp(detail.stats.commission_settled)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">إجمالي التحويلات</span>
                <span className="stat-value" style={{ fontSize: 20 }}>{formatSyp(detail.stats.payouts_total)}</span>
                <span className="stat-hint">{detail.stats.products_approved} منتج معتمد</span>
              </div>
            </div>

            <div>
              <h4 style={{ fontSize: 14.5, marginBottom: 8 }}>آخر العمولات</h4>
              {detail.commissions.length === 0 ? (
                <p className="small muted">لا توجد عمولات مسجّلة.</p>
              ) : (
                <div className="table-wrap" style={{ maxHeight: 220, overflowY: 'auto' }}>
                  <table className="table">
                    <thead>
                      <tr><th>الطلب</th><th>القيمة</th><th>العمولة</th><th>صافي الوكالة</th><th>الحالة</th></tr>
                    </thead>
                    <tbody>
                      {detail.commissions.map((c) => (
                        <tr key={c.id}>
                          <td className="strong" dir="ltr">{c.order_number || `#${c.order_id}`}</td>
                          <td className="nowrap">{formatSyp(c.base_amount)}</td>
                          <td className="nowrap small muted">{formatSyp(c.amount)}</td>
                          <td className="nowrap strong">{formatSyp(c.agency_amount)}</td>
                          <td><CommissionStatusBadge status={c.status} label={c.status_label} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <h4 style={{ fontSize: 14.5, marginBottom: 8 }}>التحويلات المالية</h4>
              {detail.payments.length === 0 ? (
                <p className="small muted">لا توجد تحويلات بعد.</p>
              ) : (
                <div className="table-wrap" style={{ maxHeight: 200, overflowY: 'auto' }}>
                  <table className="table">
                    <thead>
                      <tr><th>المرجع</th><th>المبلغ</th><th>الطريقة</th><th>الحالة</th><th>التاريخ</th></tr>
                    </thead>
                    <tbody>
                      {detail.payments.map((p) => (
                        <tr key={p.id}>
                          <td className="strong" dir="ltr">{p.reference}</td>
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
          </div>
        ) : null}
      </Modal>
    </DashShell>
  );
}

export default function AdminAgenciesPage() {
  return (
    <Suspense fallback={<div className="container page-loading" style={{ minHeight: '50vh' }}><span className="spinner" /> جارٍ التحميل...</div>}>
      <AgenciesInner />
    </Suspense>
  );
}
