'use client';

import { Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import type { Coupon, Meta } from '@/lib/types';
import { formatDate, formatNumber, formatSyp } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import DashShell from '@/components/DashShell';
import Modal from '@/components/Modal';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import {
  IconAlert, IconCheck, IconEdit, IconPlus, IconRefresh, IconSearch, IconTag, IconTrash, IconX,
} from '@/components/Icons';

interface CouponForm {
  code: string;
  description: string;
  type: 'fixed' | 'percent';
  value: string;
  min_order_total: string;
  max_discount: string;
  usage_limit: string;
  per_user_limit: string;
  starts_at: string;
  expires_at: string;
  is_active: boolean;
}

const EMPTY: CouponForm = {
  code: '', description: '', type: 'percent', value: '', min_order_total: '0', max_discount: '', usage_limit: '', per_user_limit: '1', starts_at: '', expires_at: '', is_active: true,
};

function toLocalInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function couponState(c: Coupon): { label: string; tone: string } {
  if (c.is_currently_active) return { label: 'نشط حالياً', tone: 'green' };
  if (!c.is_active) return { label: 'موقوف', tone: 'muted' };
  if (c.usage_limit && c.used_count >= c.usage_limit) return { label: 'استُنفد الحد', tone: 'red' };
  if (c.expires_at && new Date(c.expires_at).getTime() < Date.now()) return { label: 'منتهي الصلاحية', tone: 'red' };
  if (c.starts_at && new Date(c.starts_at).getTime() > Date.now()) return { label: 'لم يبدأ بعد', tone: 'amber' };
  return { label: 'غير نشط', tone: 'muted' };
}

function CouponsInner() {
  const router = useRouter();
  const pathname = usePathname() || '/admin/coupons';
  const searchParams = useSearchParams();
  const q = searchParams.get('q') || '';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);
  const { toast } = useToast();

  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [qInput, setQInput] = useState(q);
  const [busy, setBusy] = useState<number | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<CouponForm>(EMPTY);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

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
      const res = await api<{ data: Coupon[]; meta: Meta }>(`/admin/coupons?${sp.toString()}`);
      setCoupons(res.data || []);
      setMeta(res.meta || null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل الكوبونات');
    } finally {
      setLoading(false);
    }
  }, [page, q]);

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

  const openCreate = () => {
    setEditId(null);
    setForm(EMPTY);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (c: Coupon) => {
    setEditId(c.id);
    setForm({
      code: c.code,
      description: c.description || '',
      type: c.type,
      value: String(c.value ?? ''),
      min_order_total: String(c.min_order_total ?? 0),
      max_discount: c.max_discount !== null && c.max_discount !== undefined ? String(c.max_discount) : '',
      usage_limit: c.usage_limit !== null && c.usage_limit !== undefined ? String(c.usage_limit) : '',
      per_user_limit: String(c.per_user_limit ?? 1),
      starts_at: toLocalInput(c.starts_at),
      expires_at: toLocalInput(c.expires_at),
      is_active: Boolean(c.is_active),
    });
    setFormError('');
    setFormOpen(true);
  };

  const setField = <K extends keyof CouponForm>(key: K, value: CouponForm[K]) => setForm((p) => ({ ...p, [key]: value }));

  const submitForm = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const code = form.code.trim().toUpperCase();
    if (!code) return setFormError('كود الكوبون مطلوب.');
    const val = Number(form.value);
    if (!form.value || Number.isNaN(val) || val <= 0) return setFormError('قيمة الخصم يجب أن تكون أكبر من صفر.');
    if (form.type === 'percent' && val > 100) return setFormError('نسبة الخصم لا يمكن أن تتجاوز 100%.');
    const minTotal = form.min_order_total === '' ? 0 : Number(form.min_order_total);
    if (Number.isNaN(minTotal) || minTotal < 0) return setFormError('الحد الأدنى للطلب غير صحيح.');
    const maxDisc = form.max_discount === '' ? null : Number(form.max_discount);
    if (maxDisc !== null && (Number.isNaN(maxDisc) || maxDisc < 0)) return setFormError('الحد الأقصى للخصم غير صحيح.');
    const usageLimit = form.usage_limit === '' ? null : Number(form.usage_limit);
    if (usageLimit !== null && (!Number.isInteger(usageLimit) || usageLimit < 1)) return setFormError('حد الاستخدام يجب أن يكون رقماً صحيحاً 1 أو أكثر.');
    const perUser = form.per_user_limit === '' ? 1 : Number(form.per_user_limit);
    if (!Number.isInteger(perUser) || perUser < 1) return setFormError('عدد الاستخدامات لكل زبون يجب أن يكون 1 أو أكثر.');
    if (form.starts_at && form.expires_at && new Date(form.expires_at).getTime() < new Date(form.starts_at).getTime()) {
      return setFormError('تاريخ الانتهاء يجب أن يكون بعد تاريخ البدء.');
    }

    const payload: Record<string, unknown> = {
      code,
      description: form.description.trim() || null,
      type: form.type,
      value: val,
      min_order_total: minTotal,
      max_discount: maxDisc,
      usage_limit: usageLimit,
      per_user_limit: perUser,
      starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
      expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
      is_active: form.is_active,
    };

    setSaving(true);
    try {
      const res = editId
        ? await api<{ message?: string }>(`/admin/coupons/${editId}`, { method: 'PUT', body: payload })
        : await api<{ message?: string }>('/admin/coupons', { method: 'POST', body: payload });
      toast(res.message || (editId ? 'تم تحديث الكوبون' : 'تم إنشاء الكوبون'));
      setFormOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذّر حفظ الكوبون');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (c: Coupon) => {
    setBusy(c.id);
    try {
      const res = await api<{ message?: string }>(`/admin/coupons/${c.id}`, {
        method: 'PUT',
        body: {
          code: c.code,
          description: c.description || null,
          type: c.type,
          value: c.value,
          min_order_total: c.min_order_total,
          max_discount: c.max_discount ?? null,
          usage_limit: c.usage_limit ?? null,
          per_user_limit: c.per_user_limit,
          starts_at: c.starts_at || null,
          expires_at: c.expires_at || null,
          is_active: !c.is_active,
        },
      });
      toast(res.message || (c.is_active ? 'تم إيقاف الكوبون' : 'تم تفعيل الكوبون'));
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر تحديث حالة الكوبون', 'error');
    } finally {
      setBusy(null);
    }
  };

  const removeCoupon = async (c: Coupon) => {
    if (!window.confirm(`هل تريد حذف الكوبون «${c.code}» نهائياً؟`)) return;
    setBusy(c.id);
    try {
      const res = await api<{ message?: string }>(`/admin/coupons/${c.id}`, { method: 'DELETE' });
      toast(res.message || 'تم حذف الكوبون', 'info');
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر حذف الكوبون', 'error');
    } finally {
      setBusy(null);
    }
  };

  const params: Record<string, string> = {};
  searchParams.forEach((v, k) => {
    params[k] = v;
  });

  return (
    <DashShell
      role="admin"
      title="الكوبونات"
      subtitle="أنشئ أكواد خصم بنسبة مئوية أو مبلغ ثابت مع حدود استخدام وتواريخ صلاحية."
      actions={
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()} disabled={loading}>
            <IconRefresh size={15} /> تحديث
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
            <IconPlus size={16} /> إضافة كوبون
          </button>
        </>
      }
    >
      <form onSubmit={submitSearch} className="card card-pad" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="input-group grow" style={{ minWidth: 240, maxWidth: 420 }}>
          <input type="search" className="input input-sm" placeholder="ابحث بكود الكوبون..." value={qInput} onChange={(e) => setQInput(e.target.value)} aria-label="بحث في الكوبونات" />
          <button type="submit" className="btn btn-dark btn-sm" aria-label="بحث"><IconSearch size={16} /></button>
        </div>
        {q ? <button type="button" className="link-btn small" onClick={() => { setQInput(''); pushWith({ q: null }); }}>مسح البحث</button> : null}
      </form>

      <div className="card" style={{ overflow: 'hidden' }}>
        {loading && coupons.length === 0 ? (
          <div className="page-loading" style={{ minHeight: 200 }}><span className="spinner" /> جارٍ تحميل الكوبونات...</div>
        ) : error && coupons.length === 0 ? (
          <EmptyState
            icon={<IconRefresh size={26} />}
            title="تعذّر تحميل الكوبونات"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
          />
        ) : coupons.length === 0 ? (
          <EmptyState
            icon={<IconTag size={28} />}
            title="لا توجد كوبونات"
            text="أنشئ أول كوبون خصم لجذب الزبائن وزيادة المبيعات."
            action={<button type="button" className="btn btn-primary btn-sm" onClick={openCreate}><IconPlus size={16} /> إضافة كوبون</button>}
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>الكود</th>
                    <th>الخصم</th>
                    <th>الحد الأدنى للطلب</th>
                    <th>الاستخدام</th>
                    <th>الصلاحية</th>
                    <th>الحالة</th>
                    <th>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {coupons.map((c) => {
                    const st = couponState(c);
                    return (
                      <tr key={c.id}>
                        <td>
                          <span className="badge badge-dark" dir="ltr" style={{ letterSpacing: 1 }}>{c.code}</span>
                          {c.description ? <div className="cell-sub" style={{ marginTop: 4 }}>{c.description}</div> : null}
                        </td>
                        <td className="nowrap">
                          <span className="strong">{c.type === 'percent' ? `${formatNumber(c.value)}%` : formatSyp(c.value)}</span>
                          {c.type === 'percent' && c.max_discount ? <div className="cell-sub">حتى {formatSyp(c.max_discount)}</div> : null}
                        </td>
                        <td className="nowrap">{c.min_order_total > 0 ? formatSyp(c.min_order_total) : 'بدون حد'}</td>
                        <td>
                          <div className="cell-main">{c.used_count}{c.usage_limit ? ` / ${c.usage_limit}` : ''}</div>
                          <div className="cell-sub">لكل زبون: {c.per_user_limit}</div>
                        </td>
                        <td className="small">
                          {c.starts_at || c.expires_at ? (
                            <>
                              {c.starts_at ? <div>من: {formatDate(c.starts_at)}</div> : null}
                              {c.expires_at ? <div>إلى: {formatDate(c.expires_at)}</div> : null}
                            </>
                          ) : (
                            <span className="muted">دون تواريخ محددة</span>
                          )}
                        </td>
                        <td><span className={`badge badge-${st.tone}`}>{st.label}</span></td>
                        <td>
                          <div className="table-actions">
                            <button type="button" className="btn btn-outline btn-xs" onClick={() => openEdit(c)}>
                              <IconEdit size={14} /> تعديل
                            </button>
                            <button type="button" className="btn btn-ghost btn-xs" disabled={busy === c.id} onClick={() => void toggleActive(c)}>
                              {busy === c.id ? <span className="spinner" style={{ width: 12, height: 12 }} /> : c.is_active ? <IconX size={14} /> : <IconCheck size={14} />}
                              {c.is_active ? 'إيقاف' : 'تفعيل'}
                            </button>
                            <button type="button" className="btn btn-ghost btn-xs" style={{ color: 'var(--red)' }} disabled={busy === c.id} onClick={() => void removeCoupon(c)} aria-label="حذف الكوبون">
                              <IconTrash size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div style={{ padding: '4px 16px 16px' }}>
              <Pagination meta={meta} basePath="/admin/coupons" params={params} />
            </div>
          </>
        )}
      </div>

      <Modal
        open={formOpen}
        title={editId ? `تعديل الكوبون ${form.code}` : 'إضافة كوبون جديد'}
        onClose={() => { if (!saving) setFormOpen(false); }}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setFormOpen(false)} disabled={saving}>تراجع</button>
            <button type="submit" form="coupon-form" className="btn btn-primary" disabled={saving}>
              {saving ? <><span className="spinner spinner-light" style={{ width: 15, height: 15 }} /> جارٍ الحفظ...</> : editId ? 'حفظ التعديلات' : 'إنشاء الكوبون'}
            </button>
          </>
        }
      >
        <form id="coupon-form" onSubmit={submitForm} noValidate className="flex-col gap-12">
          {formError ? (
            <div className="alert alert-error" role="alert">
              <IconAlert size={17} style={{ flexShrink: 0, marginTop: 3 }} />
              <span>{formError}</span>
            </div>
          ) : null}
          <div className="form-grid">
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="cp-code">كود الكوبون <span className="req">*</span></label>
              <input id="cp-code" className="input" dir="ltr" style={{ textAlign: 'right', textTransform: 'uppercase', letterSpacing: 1 }} value={form.code} onChange={(e) => setField('code', e.target.value)} placeholder="مثال: WELCOME15" maxLength={40} required />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="cp-desc">الوصف (يظهر للزبون)</label>
              <input id="cp-desc" className="input" value={form.description} onChange={(e) => setField('description', e.target.value)} placeholder="خصم 15% على أول طلب" maxLength={200} />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="cp-type">نوع الخصم <span className="req">*</span></label>
              <select id="cp-type" className="select" value={form.type} onChange={(e) => setField('type', e.target.value as CouponForm['type'])}>
                <option value="percent">نسبة مئوية %</option>
                <option value="fixed">مبلغ ثابت (ل.س)</option>
              </select>
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="cp-val">{form.type === 'percent' ? 'نسبة الخصم (%)' : 'مبلغ الخصم (ل.س)'} <span className="req">*</span></label>
              <input id="cp-val" type="number" min={0.01} max={form.type === 'percent' ? 100 : 100000} step="0.01" className="input" value={form.value} onChange={(e) => setField('value', e.target.value)} placeholder={form.type === 'percent' ? 'مثال: 15' : 'مثال: 50'} required />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="cp-min">الحد الأدنى لإجمالي الطلب (ل.س)</label>
              <input id="cp-min" type="number" min={0} step="0.01" className="input" value={form.min_order_total} onChange={(e) => setField('min_order_total', e.target.value)} placeholder="0 = بدون حد" />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="cp-max">الحد الأقصى للخصم (للنسبة فقط)</label>
              <input id="cp-max" type="number" min={0} step="0.01" className="input" value={form.max_discount} onChange={(e) => setField('max_discount', e.target.value)} placeholder="اتركه فارغاً بدون حد أقصى" disabled={form.type !== 'percent'} />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="cp-usage">حد الاستخدام الكلي (اختياري)</label>
              <input id="cp-usage" type="number" min={1} step={1} className="input" value={form.usage_limit} onChange={(e) => setField('usage_limit', e.target.value)} placeholder="بدون حد" />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="cp-peruser">عدد مرات الاستخدام لكل زبون</label>
              <input id="cp-peruser" type="number" min={1} step={1} className="input" value={form.per_user_limit} onChange={(e) => setField('per_user_limit', e.target.value)} />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="cp-start">يبدأ من (اختياري)</label>
              <input id="cp-start" type="datetime-local" className="input" value={form.starts_at} onChange={(e) => setField('starts_at', e.target.value)} />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="cp-end">ينتهي في (اختياري)</label>
              <input id="cp-end" type="datetime-local" className="input" value={form.expires_at} onChange={(e) => setField('expires_at', e.target.value)} />
            </div>
            <div className="field span-all" style={{ margin: 0 }}>
              <label className="checkbox">
                <input type="checkbox" checked={form.is_active} onChange={(e) => setField('is_active', e.target.checked)} />
                الكوبون مفعّل (يمكن للزبائن استخدامه ضمن شروط الصلاحية)
              </label>
            </div>
          </div>
          <p className="hint">
            يُحسب الخصم على مجموع القطع قبل الشحن. إذا كان الكوبون بنسبة مئوية يمكنك تحديد حد أقصى للخصم. الشحن المجاني يُحتسب بعد خصم الكوبون.
          </p>
        </form>
      </Modal>
    </DashShell>
  );
}

export default function AdminCouponsPage() {
  return (
    <Suspense fallback={<div className="container page-loading" style={{ minHeight: '50vh' }}><span className="spinner" /> جارٍ التحميل...</div>}>
      <CouponsInner />
    </Suspense>
  );
}
