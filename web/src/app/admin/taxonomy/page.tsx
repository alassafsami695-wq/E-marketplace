'use client';

import { Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import type { Brand, Category } from '@/lib/types';
import { useToast } from '@/context/ToastContext';
import DashShell from '@/components/DashShell';
import Modal from '@/components/Modal';
import EmptyState from '@/components/EmptyState';
import {
  IconAlert, IconEdit, IconGrid, IconPlus, IconRefresh, IconStar, IconTag, IconTrash, IconX,
} from '@/components/Icons';

interface CatForm {
  name: string;
  image: string;
  sort_order: string;
}
interface BrandForm {
  name: string;
  description: string;
  logo: string;
  is_featured: boolean;
}

function TaxonomyInner() {
  const router = useRouter();
  const pathname = usePathname() || '/admin/taxonomy';
  const searchParams = useSearchParams();
  const tab = searchParams.get('tab') === 'brands' ? 'brands' : 'categories';
  const { toast } = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  // Category modal
  const [catOpen, setCatOpen] = useState(false);
  const [catEditId, setCatEditId] = useState<number | null>(null);
  const [catForm, setCatForm] = useState<CatForm>({ name: '', image: '', sort_order: '0' });
  const [catError, setCatError] = useState('');

  // Brand modal
  const [brandOpen, setBrandOpen] = useState(false);
  const [brandEditId, setBrandEditId] = useState<number | null>(null);
  const [brandForm, setBrandForm] = useState<BrandForm>({ name: '', description: '', logo: '', is_featured: false });
  const [brandError, setBrandError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cats, brs] = await Promise.all([
        api<{ data: Category[] }>('/admin/categories'),
        api<{ data: Brand[] }>('/admin/brands'),
      ]);
      setCategories(cats.data || []);
      setBrands(brs.data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل التصنيفات والماركات');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const setTab = (next: 'categories' | 'brands') => {
    router.push(next === 'brands' ? `${pathname}?tab=brands` : pathname);
  };

  /* ------------------------------ Categories ------------------------------ */
  const openCatCreate = () => {
    setCatEditId(null);
    setCatForm({ name: '', image: '', sort_order: String(categories.length) });
    setCatError('');
    setCatOpen(true);
  };
  const openCatEdit = (c: Category) => {
    setCatEditId(c.id);
    setCatForm({ name: c.name, image: c.image || '', sort_order: String(c.sort_order ?? 0) });
    setCatError('');
    setCatOpen(true);
  };
  const submitCat = async (e: FormEvent) => {
    e.preventDefault();
    setCatError('');
    if (!catForm.name.trim()) return setCatError('اسم التصنيف مطلوب.');
    const order = catForm.sort_order === '' ? 0 : Number(catForm.sort_order);
    if (!Number.isInteger(order) || order < 0) return setCatError('ترتيب العرض يجب أن يكون رقماً صحيحاً 0 أو أكثر.');
    const payload = { name: catForm.name.trim(), image: catForm.image.trim() || null, sort_order: order };
    setSaving(true);
    try {
      const res = catEditId
        ? await api<{ message?: string }>(`/admin/categories/${catEditId}`, { method: 'PUT', body: payload })
        : await api<{ message?: string }>('/admin/categories', { method: 'POST', body: payload });
      toast(res.message || 'تم الحفظ');
      setCatOpen(false);
      await load();
    } catch (err) {
      setCatError(err instanceof Error ? err.message : 'تعذّر حفظ التصنيف');
    } finally {
      setSaving(false);
    }
  };
  const removeCat = async (c: Category) => {
    if (!window.confirm(`هل تريد حذف التصنيف «${c.name}»؟`)) return;
    setBusy(`cat-${c.id}`);
    try {
      const res = await api<{ message?: string }>(`/admin/categories/${c.id}`, { method: 'DELETE' });
      toast(res.message || 'تم حذف التصنيف', 'info');
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر حذف التصنيف', 'error');
    } finally {
      setBusy(null);
    }
  };

  /* ------------------------------ Brands ------------------------------ */
  const openBrandCreate = () => {
    setBrandEditId(null);
    setBrandForm({ name: '', description: '', logo: '', is_featured: false });
    setBrandError('');
    setBrandOpen(true);
  };
  const openBrandEdit = (b: Brand) => {
    setBrandEditId(b.id);
    setBrandForm({ name: b.name, description: b.description || '', logo: b.logo || '', is_featured: Boolean(b.is_featured) });
    setBrandError('');
    setBrandOpen(true);
  };
  const submitBrand = async (e: FormEvent) => {
    e.preventDefault();
    setBrandError('');
    if (!brandForm.name.trim()) return setBrandError('اسم الماركة مطلوب.');
    const payload = {
      name: brandForm.name.trim(),
      description: brandForm.description.trim() || null,
      logo: brandForm.logo.trim() || null,
      is_featured: brandForm.is_featured,
    };
    setSaving(true);
    try {
      const res = brandEditId
        ? await api<{ message?: string }>(`/admin/brands/${brandEditId}`, { method: 'PUT', body: payload })
        : await api<{ message?: string }>('/admin/brands', { method: 'POST', body: payload });
      toast(res.message || 'تم الحفظ');
      setBrandOpen(false);
      await load();
    } catch (err) {
      setBrandError(err instanceof Error ? err.message : 'تعذّر حفظ الماركة');
    } finally {
      setSaving(false);
    }
  };
  const removeBrand = async (b: Brand) => {
    if (!window.confirm(`هل تريد حذف الماركة «${b.name}»؟ المنتجات المرتبطة بها ستبقى بدون ماركة.`)) return;
    setBusy(`brand-${b.id}`);
    try {
      const res = await api<{ message?: string }>(`/admin/brands/${b.id}`, { method: 'DELETE' });
      toast(res.message || 'تم حذف الماركة', 'info');
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر حذف الماركة', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <DashShell
      role="admin"
      title="التصنيفات والماركات"
      subtitle="إدارة تصنيفات المنتجات والماركات المعروضة في المتجر والفلاتر الذكية."
      actions={
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()} disabled={loading}>
            <IconRefresh size={15} /> تحديث
          </button>
          {tab === 'categories' ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={openCatCreate}><IconPlus size={16} /> إضافة تصنيف</button>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={openBrandCreate}><IconPlus size={16} /> إضافة ماركة</button>
          )}
        </>
      }
    >
      <div className="card" style={{ overflow: 'hidden' }}>
        <nav className="tabs" aria-label="أقسام التصنيفات والماركات" style={{ paddingTop: 6 }}>
          <button type="button" className={`tab ${tab === 'categories' ? 'is-active' : ''}`} onClick={() => setTab('categories')}>
            <IconGrid size={15} style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: 5 }} /> التصنيفات
            <span className="tab-count">{categories.length}</span>
          </button>
          <button type="button" className={`tab ${tab === 'brands' ? 'is-active' : ''}`} onClick={() => setTab('brands')}>
            <IconTag size={15} style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: 5 }} /> الماركات
            <span className="tab-count">{brands.length}</span>
          </button>
        </nav>
      </div>

      {loading && categories.length === 0 && brands.length === 0 ? (
        <div className="card page-loading" style={{ minHeight: 200 }}><span className="spinner" /> جارٍ تحميل البيانات...</div>
      ) : error ? (
        <div className="card">
          <EmptyState
            icon={<IconRefresh size={26} />}
            title="تعذّر تحميل البيانات"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
          />
        </div>
      ) : tab === 'categories' ? (
        <div className="card" style={{ overflow: 'hidden' }}>
          {categories.length === 0 ? (
            <EmptyState
              icon={<IconGrid size={28} />}
              title="لا توجد تصنيفات"
              text="أضف تصنيفات مثل الفساتين، العبايات، الحقائب، الأحذية لتظهر في المتجر والفلاتر."
              action={<button type="button" className="btn btn-primary btn-sm" onClick={openCatCreate}><IconPlus size={16} /> إضافة تصنيف</button>}
            />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>التصنيف</th><th>الرابط (Slug)</th><th>ترتيب العرض</th><th>عدد المنتجات</th><th>الصورة</th><th>إجراءات</th></tr>
                </thead>
                <tbody>
                  {categories.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <div className="flex gap-12" style={{ alignItems: 'center' }}>
                          <div className="table-thumb" style={{ width: 44, height: 44, borderRadius: 10 }}>
                            {c.image ? <img src={c.image} alt={c.name} /> : null}
                          </div>
                          <span className="cell-main">{c.name}</span>
                        </div>
                      </td>
                      <td><span className="small muted" dir="ltr">{c.slug}</span></td>
                      <td>{c.sort_order ?? 0}</td>
                      <td><span className="badge badge-muted">{c.products_count ?? 0} منتج</span></td>
                      <td className="small muted" style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} dir="ltr">{c.image || '—'}</td>
                      <td>
                        <div className="table-actions">
                          <button type="button" className="btn btn-outline btn-xs" onClick={() => openCatEdit(c)}><IconEdit size={14} /> تعديل</button>
                          <button type="button" className="btn btn-ghost btn-xs" style={{ color: 'var(--red)' }} disabled={busy === `cat-${c.id}`} onClick={() => void removeCat(c)} aria-label="حذف التصنيف">
                            {busy === `cat-${c.id}` ? <span className="spinner" style={{ width: 12, height: 12 }} /> : <IconTrash size={14} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          {brands.length === 0 ? (
            <EmptyState
              icon={<IconTag size={28} />}
              title="لا توجد ماركات"
              text="أضف ماركات مثل 440 وديادورة وغيرها لتظهر في الفلاتر الذكية وصفحة الماركات."
              action={<button type="button" className="btn btn-primary btn-sm" onClick={openBrandCreate}><IconPlus size={16} /> إضافة ماركة</button>}
            />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>الماركة</th><th>الرابط (Slug)</th><th>الوصف</th><th>عدد المنتجات</th><th>مميزة</th><th>إجراءات</th></tr>
                </thead>
                <tbody>
                  {brands.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <div className="flex gap-12" style={{ alignItems: 'center' }}>
                          <div className="table-thumb" style={{ width: 44, height: 44, borderRadius: 10 }}>
                            {b.logo ? <img src={b.logo} alt={b.name} /> : null}
                          </div>
                          <span className="cell-main">{b.name}</span>
                        </div>
                      </td>
                      <td><span className="small muted" dir="ltr">{b.slug}</span></td>
                      <td className="small muted" style={{ maxWidth: 280 }}>{b.description || '—'}</td>
                      <td><span className="badge badge-muted">{b.products_count ?? 0} منتج</span></td>
                      <td>{b.is_featured ? <span className="badge badge-gold"><IconStar size={12} /> مميزة</span> : <span className="badge badge-muted">عادية</span>}</td>
                      <td>
                        <div className="table-actions">
                          <button type="button" className="btn btn-outline btn-xs" onClick={() => openBrandEdit(b)}><IconEdit size={14} /> تعديل</button>
                          <button type="button" className="btn btn-ghost btn-xs" style={{ color: 'var(--red)' }} disabled={busy === `brand-${b.id}`} onClick={() => void removeBrand(b)} aria-label="حذف الماركة">
                            {busy === `brand-${b.id}` ? <span className="spinner" style={{ width: 12, height: 12 }} /> : <IconTrash size={14} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Category modal */}
      <Modal
        open={catOpen}
        title={catEditId ? 'تعديل التصنيف' : 'إضافة تصنيف جديد'}
        onClose={() => { if (!saving) setCatOpen(false); }}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setCatOpen(false)} disabled={saving}>تراجع</button>
            <button type="submit" form="cat-form" className="btn btn-primary" disabled={saving}>
              {saving ? <><span className="spinner spinner-light" style={{ width: 15, height: 15 }} /> جارٍ الحفظ...</> : 'حفظ'}
            </button>
          </>
        }
      >
        <form id="cat-form" onSubmit={submitCat} noValidate className="flex-col gap-12">
          {catError ? (
            <div className="alert alert-error" role="alert"><IconAlert size={17} style={{ flexShrink: 0, marginTop: 3 }} /><span>{catError}</span></div>
          ) : null}
          <div className="field">
            <label className="label" htmlFor="cat-name">اسم التصنيف <span className="req">*</span></label>
            <input id="cat-name" className="input" value={catForm.name} onChange={(e) => setCatForm((p) => ({ ...p, name: e.target.value }))} placeholder="مثال: فساتين" maxLength={120} required />
          </div>
          <div className="form-grid">
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="cat-order">ترتيب العرض</label>
              <input id="cat-order" type="number" min={0} step={1} className="input" value={catForm.sort_order} onChange={(e) => setCatForm((p) => ({ ...p, sort_order: e.target.value }))} />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="cat-image">رابط الصورة (اختياري)</label>
              <input id="cat-image" className="input" dir="ltr" style={{ textAlign: 'right' }} value={catForm.image} onChange={(e) => setCatForm((p) => ({ ...p, image: e.target.value }))} placeholder="https://..." maxLength={500} />
            </div>
          </div>
          <p className="hint">عند تغيير الاسم يُحدَّث الرابط تلقائياً. لا يمكن حذف تصنيف يحتوي على منتجات — انقل المنتجات أولاً.</p>
        </form>
      </Modal>

      {/* Brand modal */}
      <Modal
        open={brandOpen}
        title={brandEditId ? 'تعديل الماركة' : 'إضافة ماركة جديدة'}
        onClose={() => { if (!saving) setBrandOpen(false); }}
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setBrandOpen(false)} disabled={saving}>تراجع</button>
            <button type="submit" form="brand-form" className="btn btn-primary" disabled={saving}>
              {saving ? <><span className="spinner spinner-light" style={{ width: 15, height: 15 }} /> جارٍ الحفظ...</> : 'حفظ'}
            </button>
          </>
        }
      >
        <form id="brand-form" onSubmit={submitBrand} noValidate className="flex-col gap-12">
          {brandError ? (
            <div className="alert alert-error" role="alert"><IconX size={17} style={{ flexShrink: 0, marginTop: 3 }} /><span>{brandError}</span></div>
          ) : null}
          <div className="field">
            <label className="label" htmlFor="brand-name">اسم الماركة <span className="req">*</span></label>
            <input id="brand-name" className="input" value={brandForm.name} onChange={(e) => setBrandForm((p) => ({ ...p, name: e.target.value }))} placeholder="مثال: 440 / ديادورة" maxLength={120} required />
          </div>
          <div className="field">
            <label className="label" htmlFor="brand-desc">الوصف (اختياري)</label>
            <textarea id="brand-desc" className="textarea" value={brandForm.description} onChange={(e) => setBrandForm((p) => ({ ...p, description: e.target.value }))} maxLength={1000} style={{ minHeight: 80 }} />
          </div>
          <div className="field">
            <label className="label" htmlFor="brand-logo">رابط الشعار (اختياري)</label>
            <input id="brand-logo" className="input" dir="ltr" style={{ textAlign: 'right' }} value={brandForm.logo} onChange={(e) => setBrandForm((p) => ({ ...p, logo: e.target.value }))} placeholder="https://..." maxLength={500} />
          </div>
          <label className="checkbox">
            <input type="checkbox" checked={brandForm.is_featured} onChange={(e) => setBrandForm((p) => ({ ...p, is_featured: e.target.checked }))} />
            ماركة مميزة (تظهر في مقدمة صفحة الماركات والفلاتر)
          </label>
          <p className="hint">عند حذف الماركة تبقى المنتجات كما هي لكن بدون ماركة.</p>
        </form>
      </Modal>
    </DashShell>
  );
}

export default function AdminTaxonomyPage() {
  return (
    <Suspense fallback={<div className="container page-loading" style={{ minHeight: '50vh' }}><span className="spinner" /> جارٍ التحميل...</div>}>
      <TaxonomyInner />
    </Suspense>
  );
}
