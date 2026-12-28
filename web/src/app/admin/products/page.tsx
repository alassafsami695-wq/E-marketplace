'use client';

import { Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import type { Meta, Product, Store } from '@/lib/types';
import { formatDate, formatSyp } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import DashShell from '@/components/DashShell';
import Modal from '@/components/Modal';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import { ApprovalBadge } from '@/components/StatusBadge';
import {
  IconAlert, IconCheckCircle, IconClock, IconEye, IconEyeOff, IconHanger, IconRefresh, IconSearch, IconTrash, IconX, IconXCircle,
} from '@/components/Icons';

const TABS = [
  { key: '', label: 'الكل' },
  { key: 'pending', label: 'بانتظار الاعتماد' },
  { key: 'approved', label: 'معتمدة' },
  { key: 'rejected', label: 'مرفوضة' },
];

function AdminProductsInner() {
  const router = useRouter();
  const pathname = usePathname() || '/admin/products';
  const searchParams = useSearchParams();
  const approval = searchParams.get('approval_status') || '';
  const q = searchParams.get('q') || '';
  const storeId = searchParams.get('store_id') || '';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);
  const { toast } = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [qInput, setQInput] = useState(q);
  const [busy, setBusy] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<Product | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [rejecting, setRejecting] = useState(false);

  useEffect(() => {
    setQInput(q);
  }, [q]);

  useEffect(() => {
    api<{ data: Store[] }>('/admin/stores?per_page=50')
      .then((res) => setStores(res.data || []))
      .catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const sp = new URLSearchParams();
      sp.set('page', String(page));
      sp.set('per_page', '12');
      if (approval) sp.set('approval_status', approval);
      if (q) sp.set('q', q);
      if (storeId) sp.set('store_id', storeId);
      const res = await api<{ data: Product[]; meta: Meta; counts: Record<string, number> }>(`/admin/products?${sp.toString()}`);
      setProducts(res.data || []);
      setMeta(res.meta || null);
      setCounts(res.counts || {});
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل المنتجات');
    } finally {
      setLoading(false);
    }
  }, [page, approval, q, storeId]);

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

  const setApproval = async (p: Product, status: 'approved' | 'pending') => {
    setBusy(`${status}-${p.id}`);
    try {
      const res = await api<{ message?: string }>(`/admin/products/${p.id}/approval`, {
        method: 'PATCH',
        body: { approval_status: status },
      });
      toast(res.message || 'تم تحديث حالة الاعتماد');
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر تحديث حالة الاعتماد', 'error');
    } finally {
      setBusy(null);
    }
  };

  const openReject = (p: Product) => {
    setRejectTarget(p);
    setRejectReason('');
    setRejectError('');
  };

  const submitReject = async () => {
    if (!rejectTarget) return;
    setRejectError('');
    if (!rejectReason.trim()) {
      setRejectError('يرجى كتابة سبب الرفض ليصل إلى الوكالة.');
      return;
    }
    setRejecting(true);
    try {
      const res = await api<{ message?: string }>(`/admin/products/${rejectTarget.id}/approval`, {
        method: 'PATCH',
        body: { approval_status: 'rejected', rejection_reason: rejectReason.trim() },
      });
      toast(res.message || 'تم رفض المنتج');
      setRejectTarget(null);
      await load();
    } catch (e) {
      setRejectError(e instanceof Error ? e.message : 'تعذّر رفض المنتج');
    } finally {
      setRejecting(false);
    }
  };

  const toggleActive = async (p: Product) => {
    setBusy(`toggle-${p.id}`);
    try {
      const res = await api<{ message?: string }>(`/admin/products/${p.id}/toggle-active`, { method: 'PATCH' });
      toast(res.message || 'تم تحديث حالة العرض');
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر تحديث حالة العرض', 'error');
    } finally {
      setBusy(null);
    }
  };

  const removeProduct = async (p: Product) => {
    if (!window.confirm(`هل تريد حذف المنتج «${p.name}» نهائياً؟ لا يمكن التراجع.`)) return;
    setBusy(`delete-${p.id}`);
    try {
      const res = await api<{ message?: string }>(`/admin/products/${p.id}`, { method: 'DELETE' });
      toast(res.message || 'تم حذف المنتج', 'info');
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر حذف المنتج', 'error');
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
      title="اعتماد المنتجات"
      subtitle="راجع منتجات الوكالات واعتمدها أو ارفضها مع ذكر السبب، وتحكّم بعرضها للزبائن."
      actions={
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()} disabled={loading}>
          <IconRefresh size={15} /> تحديث
        </button>
      }
    >
      <div className="card" style={{ overflow: 'hidden' }}>
        <nav className="tabs" aria-label="تصفية حسب الاعتماد" style={{ paddingTop: 6 }}>
          {TABS.map((t) => (
            <button key={t.key || 'all'} type="button" className={`tab ${approval === t.key ? 'is-active' : ''}`} onClick={() => pushWith({ approval_status: t.key || null })}>
              {t.label}
              <span className="tab-count">{t.key === '' ? counts.all || 0 : counts[t.key] || 0}</span>
            </button>
          ))}
        </nav>
      </div>

      <form onSubmit={submitSearch} className="card card-pad" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="input-group grow" style={{ minWidth: 240, maxWidth: 440 }}>
          <input type="search" className="input input-sm" placeholder="ابحث باسم المنتج أو الوكالة..." value={qInput} onChange={(e) => setQInput(e.target.value)} aria-label="بحث في المنتجات" />
          <button type="submit" className="btn btn-dark btn-sm" aria-label="بحث"><IconSearch size={16} /></button>
        </div>
        <select className="select select-sm" style={{ maxWidth: 220 }} value={storeId} onChange={(e) => pushWith({ store_id: e.target.value || null })} aria-label="تصفية حسب الوكالة">
          <option value="">جميع الوكالات</option>
          {stores.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        {q || storeId ? (
          <button type="button" className="link-btn small" onClick={() => { setQInput(''); pushWith({ q: null, store_id: null }); }}>مسح الفلاتر</button>
        ) : null}
      </form>

      <div className="card" style={{ overflow: 'hidden' }}>
        {loading && products.length === 0 ? (
          <div className="page-loading" style={{ minHeight: 200 }}><span className="spinner" /> جارٍ تحميل المنتجات...</div>
        ) : error && products.length === 0 ? (
          <EmptyState
            icon={<IconRefresh size={26} />}
            title="تعذّر تحميل المنتجات"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
          />
        ) : products.length === 0 ? (
          <EmptyState icon={<IconHanger size={28} />} title="لا توجد منتجات مطابقة" text="لا توجد منتجات بهذه التصفية حالياً." />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>المنتج</th>
                    <th>الوكالة</th>
                    <th>التصنيف / الماركة</th>
                    <th>السعر</th>
                    <th>الخيارات / المخزون</th>
                    <th>الاعتماد</th>
                    <th>العرض</th>
                    <th>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => {
                    const variants = p.variants || [];
                    const totalStock = variants.reduce((s, v) => s + (v.is_available ? v.stock_quantity : 0), 0);
                    const purchasable = variants.filter((v) => v.is_purchasable).length;
                    const visible = p.is_active && p.approval_status === 'approved';
                    return (
                      <tr key={p.id}>
                        <td>
                          <div className="flex gap-12" style={{ alignItems: 'center' }}>
                            <div className="table-thumb">
                              {p.images?.[0] ? <img src={p.images[0]} alt={p.name} /> : null}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div className="cell-main clamp-1" style={{ maxWidth: 230 }}>{p.name}</div>
                              <div className="cell-sub">أُضيف {formatDate(p.created_at)}</div>
                              {p.approval_status === 'rejected' && p.rejection_reason ? (
                                <div className="xsmall" style={{ color: 'var(--red)', marginTop: 2 }}>سبب الرفض: {p.rejection_reason}</div>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="small">
                          <div className="cell-main">{p.store?.name || '—'}</div>
                          {p.store?.city ? <div className="cell-sub">{p.store.city}</div> : null}
                        </td>
                        <td>
                          <div className="cell-main">{p.category?.name || '—'}</div>
                          <div className="cell-sub">{p.brand?.name || 'بدون ماركة'}</div>
                        </td>
                        <td className="nowrap">
                          <span className="strong">{formatSyp(p.price)}</span>
                          {p.compare_at_price ? <div className="cell-sub" style={{ textDecoration: 'line-through' }}>{formatSyp(p.compare_at_price)}</div> : null}
                        </td>
                        <td>
                          <div className="cell-main">{variants.length} خيار • {purchasable} متاح</div>
                          <div className="cell-sub">المخزون المتاح: {totalStock}</div>
                        </td>
                        <td><ApprovalBadge status={p.approval_status} /></td>
                        <td>
                          <span className={`badge ${visible ? 'badge-green' : 'badge-muted'}`}>
                            {visible ? 'ظاهر للزبائن' : !p.is_active ? 'موقوف من الإدارة' : 'غير ظاهر (بانتظار الاعتماد)'}
                          </span>
                        </td>
                        <td>
                          <div className="table-actions">
                            {p.approval_status !== 'approved' ? (
                              <button
                                type="button"
                                className="btn btn-primary btn-xs"
                                disabled={busy === `approved-${p.id}` || variants.length === 0}
                                onClick={() => void setApproval(p, 'approved')}
                                title={variants.length === 0 ? 'لا يمكن اعتماد منتج بدون خيارات' : 'اعتماد المنتج'}
                              >
                                {busy === `approved-${p.id}` ? <span className="spinner spinner-light" style={{ width: 12, height: 12 }} /> : <IconCheckCircle size={14} />} اعتماد
                              </button>
                            ) : null}
                            {p.approval_status !== 'rejected' ? (
                              <button type="button" className="btn btn-outline btn-xs" style={{ color: 'var(--red)', borderColor: '#e9c4c4' }} onClick={() => openReject(p)}>
                                <IconXCircle size={14} /> رفض
                              </button>
                            ) : null}
                            {p.approval_status !== 'pending' ? (
                              <button type="button" className="btn btn-ghost btn-xs" disabled={busy === `pending-${p.id}`} onClick={() => void setApproval(p, 'pending')} title="إعادة إلى قيد المراجعة">
                                {busy === `pending-${p.id}` ? <span className="spinner" style={{ width: 12, height: 12 }} /> : <IconClock size={14} />} إعادة للمراجعة
                              </button>
                            ) : null}
                            <button type="button" className="btn btn-ghost btn-xs" disabled={busy === `toggle-${p.id}`} onClick={() => void toggleActive(p)} title={p.is_active ? 'إيقاف العرض' : 'تفعيل العرض'}>
                              {busy === `toggle-${p.id}` ? <span className="spinner" style={{ width: 12, height: 12 }} /> : p.is_active ? <IconEyeOff size={14} /> : <IconEye size={14} />}
                              {p.is_active ? 'إيقاف العرض' : 'تفعيل العرض'}
                            </button>
                            {visible ? (
                              <Link href={`/product/${p.slug}`} target="_blank" className="btn btn-ghost btn-xs">
                                <IconEye size={14} /> معاينة
                              </Link>
                            ) : null}
                            <button type="button" className="btn btn-ghost btn-xs" style={{ color: 'var(--red)' }} disabled={busy === `delete-${p.id}`} onClick={() => void removeProduct(p)} aria-label="حذف المنتج">
                              {busy === `delete-${p.id}` ? <span className="spinner" style={{ width: 12, height: 12 }} /> : <IconTrash size={14} />}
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
              <Pagination meta={meta} basePath="/admin/products" params={params} />
            </div>
          </>
        )}
      </div>

      <Modal
        open={Boolean(rejectTarget)}
        title="رفض المنتج"
        onClose={() => { if (!rejecting) setRejectTarget(null); }}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setRejectTarget(null)} disabled={rejecting}>تراجع</button>
            <button type="button" className="btn btn-danger" onClick={() => void submitReject()} disabled={rejecting}>
              {rejecting ? <><span className="spinner spinner-light" style={{ width: 15, height: 15 }} /> جارٍ الرفض...</> : 'تأكيد رفض المنتج'}
            </button>
          </>
        }
      >
        {rejectTarget ? (
          <>
            <div className="alert alert-warn mb-16">
              <IconAlert size={18} style={{ flexShrink: 0, marginTop: 3 }} />
              <span>
                سيتم رفض المنتج «<strong>{rejectTarget.name}</strong>» وإشعار الوكالة بسبب الرفض. يمكن للوكالة تعديله وإعادة إرساله للمراجعة.
              </span>
            </div>
            {rejectError ? (
              <div className="alert alert-error mb-12" role="alert">
                <IconX size={17} style={{ flexShrink: 0, marginTop: 3 }} />
                <span>{rejectError}</span>
              </div>
            ) : null}
            <div className="field">
              <label className="label" htmlFor="reject-product-reason">سبب الرفض <span className="req">*</span></label>
              <textarea
                id="reject-product-reason"
                className="textarea"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="مثال: جودة الصور منخفضة، الوصف غير مكتمل، السعر غير منطقي..."
                maxLength={300}
                required
              />
            </div>
          </>
        ) : null}
      </Modal>
    </DashShell>
  );
}

export default function AdminProductsPage() {
  return (
    <Suspense fallback={<div className="container page-loading" style={{ minHeight: '50vh' }}><span className="spinner" /> جارٍ التحميل...</div>}>
      <AdminProductsInner />
    </Suspense>
  );
}
