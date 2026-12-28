'use client';

import { Fragment, Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import type { Meta, Product } from '@/lib/types';
import { formatDate, formatSyp } from '@/lib/format';
import { useToast } from '@/context/ToastContext';
import DashShell from '@/components/DashShell';
import Pagination from '@/components/Pagination';
import EmptyState from '@/components/EmptyState';
import { ApprovalBadge } from '@/components/StatusBadge';
import {
  IconAlert, IconCheck, IconEdit, IconEye, IconEyeOff, IconHanger, IconPlus, IconRefresh, IconSearch, IconTrash, IconX,
} from '@/components/Icons';

const TABS = [
  { key: '', label: 'الكل' },
  { key: 'pending', label: 'بانتظار الاعتماد' },
  { key: 'approved', label: 'معتمدة' },
  { key: 'rejected', label: 'مرفوضة' },
];

function AgencyProductsInner() {
  const router = useRouter();
  const pathname = usePathname() || '/agency/products';
  const searchParams = useSearchParams();
  const approval = searchParams.get('approval_status') || '';
  const q = searchParams.get('q') || '';
  const page = Math.max(1, Number(searchParams.get('page') || '1') || 1);

  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [qInput, setQInput] = useState(q);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [stockDraft, setStockDraft] = useState<Record<number, string>>({});

  useEffect(() => {
    setQInput(q);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const sp = new URLSearchParams();
      sp.set('page', String(page));
      sp.set('per_page', '10');
      if (approval) sp.set('approval_status', approval);
      if (q) sp.set('q', q);
      const res = await api<{ data: Product[]; meta: Meta; counts: Record<string, number> }>(`/agency/products?${sp.toString()}`);
      setProducts(res.data || []);
      setMeta(res.meta || null);
      setCounts(res.counts || {});
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر تحميل المنتجات');
    } finally {
      setLoading(false);
    }
  }, [page, approval, q]);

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

  const toggleActive = async (p: Product) => {
    setBusy(`active-${p.id}`);
    try {
      const res = await api<{ message?: string }>(`/agency/products/${p.id}/toggle-active`, { method: 'POST' });
      toast(res.message || 'تم التحديث');
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر التحديث', 'error');
    } finally {
      setBusy(null);
    }
  };

  const removeProduct = async (p: Product) => {
    if (!window.confirm(`هل تريدين حذف المنتج «${p.name}» نهائياً؟ لا يمكن التراجع عن هذا الإجراء.`)) return;
    setBusy(`delete-${p.id}`);
    try {
      const res = await api<{ message?: string }>(`/agency/products/${p.id}`, { method: 'DELETE' });
      toast(res.message || 'تم حذف المنتج', 'info');
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر حذف المنتج', 'error');
    } finally {
      setBusy(null);
    }
  };

  const patchVariant = async (variantId: number, payload: Record<string, unknown>, key: string) => {
    setBusy(key);
    try {
      const res = await api<{ message?: string }>(`/agency/variants/${variantId}/availability`, { method: 'PATCH', body: payload });
      toast(res.message || 'تم التحديث');
      setExpanded((cur) => cur);
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر تحديث الخيار', 'error');
    } finally {
      setBusy(null);
    }
  };

  const deleteVariant = async (variantId: number) => {
    if (!window.confirm('هل تريدين حذف هذا المقاس/اللون من المنتج؟')) return;
    setBusy(`delv-${variantId}`);
    try {
      const res = await api<{ message?: string }>(`/agency/variants/${variantId}`, { method: 'DELETE' });
      toast(res.message || 'تم حذف الخيار', 'info');
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر حذف الخيار', 'error');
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
      role="agency"
      title="المنتجات"
      subtitle="أضيفي قطعك، حدّثي المقاسات والألوان والكميات، وتحكّمي بالتوفر بضغطة واحدة."
      actions={
        <>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()} disabled={loading}>
            <IconRefresh size={15} /> تحديث
          </button>
          <Link href="/agency/products/new" className="btn btn-primary btn-sm">
            <IconPlus size={16} /> إضافة منتج جديد
          </Link>
        </>
      }
    >
      <div className="card" style={{ overflow: 'hidden' }}>
        <nav className="tabs" aria-label="تصفية المنتجات" style={{ paddingTop: 6 }}>
          {TABS.map((t) => (
            <button key={t.key || 'all'} type="button" className={`tab ${approval === t.key ? 'is-active' : ''}`} onClick={() => pushWith({ approval_status: t.key || null })}>
              {t.label}
              <span className="tab-count">{t.key === '' ? counts.all || 0 : counts[t.key] || 0}</span>
            </button>
          ))}
        </nav>
      </div>

      <form onSubmit={submitSearch} className="card card-pad" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="input-group grow" style={{ minWidth: 240, maxWidth: 480 }}>
          <input type="search" className="input input-sm" placeholder="ابحث باسم المنتج..." value={qInput} onChange={(e) => setQInput(e.target.value)} aria-label="بحث في المنتجات" />
          <button type="submit" className="btn btn-dark btn-sm" aria-label="بحث"><IconSearch size={16} /></button>
        </div>
        {q ? (
          <button type="button" className="link-btn small" onClick={() => { setQInput(''); pushWith({ q: null }); }}>مسح البحث</button>
        ) : null}
      </form>

      <div className="card" style={{ overflow: 'hidden' }}>
        {loading && products.length === 0 ? (
          <div className="page-loading" style={{ minHeight: 200 }}>
            <span className="spinner" /> جارٍ تحميل المنتجات...
          </div>
        ) : error && products.length === 0 ? (
          <EmptyState
            icon={<IconRefresh size={26} />}
            title="تعذّر تحميل المنتجات"
            text={error}
            action={<button type="button" className="btn btn-outline btn-sm" onClick={() => void load()}>إعادة المحاولة</button>}
          />
        ) : products.length === 0 ? (
          <EmptyState
            icon={<IconHanger size={28} />}
            title="لا توجد منتجات بعد"
            text="ابدئي بإضافة أول منتج إلى واجهة وكالتك. سيظهر للزبائن بعد اعتماد الإدارة."
            action={<Link href="/agency/products/new" className="btn btn-primary btn-sm"><IconPlus size={16} /> إضافة منتج جديد</Link>}
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>المنتج</th>
                    <th>التصنيف / الماركة</th>
                    <th>السعر</th>
                    <th>الخيارات والمخزون</th>
                    <th>الاعتماد</th>
                    <th>الحالة</th>
                    <th>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => {
                    const variants = p.variants || [];
                    const totalStock = variants.reduce((s, v) => s + (v.is_available ? v.stock_quantity : 0), 0);
                    const isOpen = expanded === p.id;
                    const visible = p.is_active && p.approval_status === 'approved';
                    return (
                      <Fragment key={p.id}>
                        <tr>
                          <td>
                            <div className="flex gap-12" style={{ alignItems: 'center' }}>
                              <div className="table-thumb">
                                {p.images?.[0] ? <img src={p.images[0]} alt={p.name} /> : null}
                              </div>
                              <div style={{ minWidth: 0 }}>
                                <div className="cell-main clamp-1" style={{ maxWidth: 240 }}>{p.name}</div>
                                <div className="cell-sub">أُضيف {formatDate(p.created_at)}</div>
                                {p.approval_status === 'rejected' && p.rejection_reason ? (
                                  <div className="xsmall" style={{ color: 'var(--red)', marginTop: 2 }}>سبب الرفض: {p.rejection_reason}</div>
                                ) : null}
                              </div>
                            </div>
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
                            <button type="button" className="btn btn-ghost btn-xs" onClick={() => setExpanded(isOpen ? null : p.id)} aria-expanded={isOpen}>
                              {variants.length} خيار • متوفر {totalStock}
                              <span className="xsmall muted">({isOpen ? 'إغلاق' : 'إدارة سريعة'})</span>
                            </button>
                          </td>
                          <td><ApprovalBadge status={p.approval_status} /></td>
                          <td>
                            <span className={`badge ${visible ? 'badge-green' : 'badge-muted'}`}>
                              {visible ? 'منشور للزبائن' : p.is_active ? 'غير مرئي (بانتظار الاعتماد)' : 'مخفي مؤقتاً'}
                            </span>
                          </td>
                          <td>
                            <div className="table-actions">
                              <Link href={`/agency/products/${p.id}/edit`} className="btn btn-outline btn-xs">
                                <IconEdit size={14} /> تعديل
                              </Link>
                              <button type="button" className="btn btn-ghost btn-xs" onClick={() => void toggleActive(p)} disabled={busy === `active-${p.id}`} title={p.is_active ? 'إخفاء مؤقت' : 'إعادة نشر'}>
                                {busy === `active-${p.id}` ? <span className="spinner" style={{ width: 13, height: 13 }} /> : p.is_active ? <IconEyeOff size={14} /> : <IconEye size={14} />}
                                {p.is_active ? 'إخفاء' : 'إظهار'}
                              </button>
                              <button type="button" className="btn btn-ghost btn-xs" style={{ color: 'var(--red)' }} onClick={() => void removeProduct(p)} disabled={busy === `delete-${p.id}`} aria-label="حذف المنتج">
                                {busy === `delete-${p.id}` ? <span className="spinner" style={{ width: 13, height: 13 }} /> : <IconTrash size={14} />}
                              </button>
                            </div>
                          </td>
                        </tr>

                        {isOpen ? (
                          <tr>
                            <td colSpan={7} style={{ background: '#fbf9f6', padding: '14px 18px' }}>
                              <div className="flex-between mb-12" style={{ flexWrap: 'wrap' }}>
                                <strong style={{ fontSize: 13.5 }}>
                                  <IconAlert size={15} style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: 6, color: 'var(--gold)' }} />
                                  التحكم السريع بالتوفر — {p.name}
                                </strong>
                                <div className="flex gap-8">
                                  <Link href={`/agency/products/${p.id}/edit`} className="btn btn-outline btn-xs"><IconEdit size={14} /> صفحة التعديل الكاملة (إضافة/تعديل الخيارات)</Link>
                                  <button type="button" className="btn btn-ghost btn-xs" onClick={() => setExpanded(null)}><IconX size={14} /> إغلاق</button>
                                </div>
                              </div>

                              {variants.length === 0 ? (
                                <p className="small muted">لا توجد خيارات لهذا المنتج — أضيفي مقاسات وألواناً من صفحة التعديل.</p>
                              ) : (
                                <div className="variant-list">
                                  {variants.map((v) => {
                                    const draft = stockDraft[v.id] ?? String(v.stock_quantity);
                                    const busySave = busy === `stock-${v.id}`;
                                    const busyToggle = busy === `avail-${v.id}`;
                                    const busyDel = busy === `delv-${v.id}`;
                                    return (
                                      <div key={v.id} className="variant-row" style={{ alignItems: 'center' }}>
                                        <div className="flex gap-8" style={{ alignItems: 'center', minWidth: 150, flex: '1 1 180px' }}>
                                          <span className="swatch-dot" style={{ background: v.color_hex || '#c9bfb2', display: 'inline-block' }} />
                                          <div>
                                            <div className="strong small">{v.color} — {v.size}</div>
                                            <div className="xsmall muted">
                                              {v.sku ? `SKU: ${v.sku}` : 'بدون رمز'}
                                              {v.price_override ? ` • سعر خاص ${formatSyp(v.price_override)}` : ''}
                                            </div>
                                          </div>
                                        </div>

                                        <span className={`badge ${v.is_purchasable ? 'badge-green' : v.stock_quantity <= 0 && v.is_available ? 'badge-amber' : 'badge-red'}`}>
                                          {v.is_purchasable ? 'متوفر للزبائن' : v.stock_quantity <= 0 && v.is_available ? 'نفدت الكمية' : 'موقوف مؤقتاً'}
                                        </span>

                                        <div className="flex gap-8" style={{ alignItems: 'center' }}>
                                          <input
                                            type="number"
                                            min={0}
                                            className="input input-sm"
                                            style={{ width: 72, textAlign: 'center' }}
                                            value={draft}
                                            onChange={(e) => setStockDraft((prev) => ({ ...prev, [v.id]: e.target.value }))}
                                            aria-label={`كمية ${v.color} ${v.size}`}
                                          />
                                          <button
                                            type="button"
                                            className="btn btn-outline btn-xs"
                                            disabled={busySave || Number(draft) === v.stock_quantity}
                                            onClick={() => void patchVariant(v.id, { stock_quantity: Math.max(0, Number(draft) || 0), is_available: true }, `stock-${v.id}`)}
                                            title="حفظ الكمية"
                                          >
                                            {busySave ? <span className="spinner" style={{ width: 12, height: 12 }} /> : <IconCheck size={14} />} حفظ الكمية
                                          </button>
                                          <button
                                            type="button"
                                            className={`btn btn-xs ${v.is_available ? 'btn-ghost' : 'btn-success'}`}
                                            disabled={busyToggle}
                                            onClick={() => void patchVariant(v.id, { is_available: !v.is_available }, `avail-${v.id}`)}
                                          >
                                            {busyToggle ? <span className="spinner" style={{ width: 12, height: 12 }} /> : v.is_available ? 'إيقاف مؤقت' : 'تفعيل'}
                                          </button>
                                          <button
                                            type="button"
                                            className="btn btn-ghost btn-xs"
                                            style={{ color: 'var(--red)' }}
                                            disabled={busyDel}
                                            onClick={() => void deleteVariant(v.id)}
                                            aria-label="حذف الخيار"
                                          >
                                            {busyDel ? <span className="spinner" style={{ width: 12, height: 12 }} /> : <IconTrash size={14} />}
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div style={{ padding: '4px 16px 16px' }}>
              <Pagination meta={meta} basePath="/agency/products" params={params} />
            </div>
          </>
        )}
      </div>
    </DashShell>
  );
}

export default function AgencyProductsPage() {
  return (
    <Suspense fallback={<div className="container page-loading" style={{ minHeight: '50vh' }}><span className="spinner" /> جارٍ التحميل...</div>}>
      <AgencyProductsInner />
    </Suspense>
  );
}
