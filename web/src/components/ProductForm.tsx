'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import type { Brand, Category, Product, Variant } from '@/lib/types';
import { useToast } from '@/context/ToastContext';
import { IconArrowRight, IconCheckCircle, IconPlus, IconRefresh, IconTrash, IconUpload, IconX } from '@/components/Icons';

interface VariantRow {
  key: string;
  id?: number;
  size: string;
  color: string;
  color_hex: string;
  sku: string;
  price_override: string;
  stock_quantity: string;
  is_available: boolean;
}

const COMMON_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const COMMON_SIZES_SHOES = ['36', '37', '38', '39', '40', '41', '42', '43', '44'];

let rowSeq = 0;
function newRow(partial: Partial<VariantRow> = {}): VariantRow {
  rowSeq += 1;
  return {
    key: `row-${Date.now()}-${rowSeq}`,
    size: '',
    color: '',
    color_hex: '#1c1c1c',
    sku: '',
    price_override: '',
    stock_quantity: '5',
    is_available: true,
    ...partial,
  };
}

export default function ProductForm({ productId }: { productId?: number }) {
  const router = useRouter();
  const { toast } = useToast();
  const isEdit = Boolean(productId);
  const fileRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [compareAt, setCompareAt] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);

  const [variants, setVariants] = useState<VariantRow[]>([newRow({ color: 'أسود', color_hex: '#1c1c1c' })]);
  const [bulkColor, setBulkColor] = useState('');
  const [bulkHex, setBulkHex] = useState('#6d1f2c');
  const [bulkSizes, setBulkSizes] = useState<string[]>(['S', 'M', 'L', 'XL']);
  const [bulkStock, setBulkStock] = useState('5');

  const [approvalStatus, setApprovalStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadRefs = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [catsRes, brandsRes, prodRes] = await Promise.all([
        api<{ data: Category[] }>('/categories', { auth: false }),
        api<{ data: Brand[] }>('/brands', { auth: false }),
        isEdit ? api<{ data: Product }>(`/agency/products/${productId}`) : Promise.resolve(null),
      ]);
      setCategories(catsRes.data || []);
      setBrands(brandsRes.data || []);
      if (prodRes?.data) {
        const p = prodRes.data;
        setName(p.name || '');
        setCategoryId(p.category?.id ? String(p.category.id) : '');
        setBrandId(p.brand?.id ? String(p.brand.id) : '');
        setDescription(p.description || '');
        setPrice(String(p.price ?? ''));
        setCompareAt(p.compare_at_price ? String(p.compare_at_price) : '');
        setImages(p.images || []);
        setApprovalStatus(p.approval_status || 'pending');
        setRejectionReason(p.rejection_reason || null);
        const rows: VariantRow[] = (p.variants || []).map((v: Variant) => ({
          key: `v-${v.id}`,
          id: v.id,
          size: v.size,
          color: v.color,
          color_hex: v.color_hex || '#1c1c1c',
          sku: v.sku || '',
          price_override: v.price_override !== null && v.price_override !== undefined ? String(v.price_override) : '',
          stock_quantity: String(v.stock_quantity ?? 0),
          is_available: Boolean(v.is_available),
        }));
        setVariants(rows.length ? rows : [newRow()]);
      }
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'تعذّر تحميل البيانات');
    } finally {
      setLoading(false);
    }
  }, [isEdit, productId]);

  useEffect(() => {
    void loadRefs();
  }, [loadRefs]);

  /* ------------------------------ Images ------------------------------ */
  const onPickFile = async (file: File | null) => {
    if (!file) return;
    if (images.length >= 8) {
      toast('الحد الأقصى 8 صور للمنتج', 'error');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await api<{ data: { url: string; path: string }; message?: string }>('/agency/products/images', {
        method: 'POST',
        formData: fd,
      });
      setImages((prev) => [...prev, res.data.url]);
      toast(res.message || 'تم رفع الصورة بنجاح');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'تعذّر رفع الصورة', 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const addImageUrl = () => {
    const url = imageUrlInput.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url) && !url.startsWith('/')) {
      toast('يرجى إدخال رابط صورة صحيح يبدأ بـ http(s) أو /', 'error');
      return;
    }
    if (images.length >= 8) {
      toast('الحد الأقصى 8 صور للمنتج', 'error');
      return;
    }
    setImages((prev) => [...prev, url]);
    setImageUrlInput('');
  };

  const removeImage = (idx: number) => setImages((prev) => prev.filter((_, i) => i !== idx));

  const makeMain = (idx: number) => {
    if (idx === 0) return;
    setImages((prev) => {
      const next = [...prev];
      const [picked] = next.splice(idx, 1);
      return [picked, ...next];
    });
  };

  /* ------------------------------ Variants ------------------------------ */
  const updateRow = (key: string, patch: Partial<VariantRow>) => {
    setVariants((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const addRow = (partial: Partial<VariantRow> = {}) => {
    setVariants((prev) => [...prev, newRow(partial)]);
  };

  const removeRow = (key: string) => {
    setVariants((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.key !== key)));
  };

  const duplicateRow = (row: VariantRow) => {
    addRow({
      color: row.color,
      color_hex: row.color_hex,
      price_override: row.price_override,
      stock_quantity: row.stock_quantity,
      is_available: row.is_available,
      size: '',
    });
  };

  const toggleBulkSize = (s: string) => {
    setBulkSizes((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const addBulkVariants = () => {
    const color = bulkColor.trim();
    if (!color) {
      toast('اكتبي اسم اللون أولاً', 'info');
      return;
    }
    if (bulkSizes.length === 0) {
      toast('اختاري مقاساً واحداً على الأقل', 'info');
      return;
    }
    const existing = new Set(variants.map((r) => `${r.size.trim().toLowerCase()}|${r.color.trim().toLowerCase()}`));
    const additions: VariantRow[] = [];
    bulkSizes.forEach((s) => {
      const k = `${s.toLowerCase()}|${color.toLowerCase()}`;
      if (existing.has(k)) return;
      existing.add(k);
      additions.push(newRow({ size: s, color, color_hex: bulkHex, stock_quantity: bulkStock || '0' }));
    });
    if (additions.length === 0) {
      toast('جميع هذه المقاسات مضافة مسبقاً لهذا اللون', 'info');
      return;
    }
    setVariants((prev) => [...prev, ...additions]);
    toast(`تمت إضافة ${additions.length} خيار جديد`);
  };

  /* ------------------------------ Submit ------------------------------ */
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!name.trim()) return setFormError('اسم المنتج مطلوب.');
    if (!categoryId) return setFormError('يرجى اختيار التصنيف.');
    const priceNum = Number(price);
    if (!price || Number.isNaN(priceNum) || priceNum < 1) return setFormError('يرجى إدخال سعر صحيح (1 ل.س على الأقل).');
    if (compareAt && Number(compareAt) > 0 && Number(compareAt) <= priceNum) {
      return setFormError('السعر قبل الخصم يجب أن يكون أعلى من السعر الحالي.');
    }
    if (variants.length === 0) return setFormError('أضيفي خياراً واحداً على الأقل (مقاس + لون + كمية).');

    const seen = new Set<string>();
    const cleaned: Record<string, unknown>[] = [];
    for (let i = 0; i < variants.length; i++) {
      const v = variants[i];
      const label = `الخيار رقم ${i + 1}`;
      if (!v.size.trim()) return setFormError(`${label}: المقاس مطلوب.`);
      if (!v.color.trim()) return setFormError(`${label}: اللون مطلوب.`);
      const stockNum = Number(v.stock_quantity);
      if (v.stock_quantity === '' || Number.isNaN(stockNum) || stockNum < 0 || !Number.isInteger(stockNum)) {
        return setFormError(`${label}: الكمية يجب أن تكون رقماً صحيحاً 0 أو أكثر.`);
      }
      if (v.price_override !== '' && (Number.isNaN(Number(v.price_override)) || Number(v.price_override) < 0)) {
        return setFormError(`${label}: السعر الخاص غير صحيح.`);
      }
      const k = `${v.size.trim().toLowerCase()}|${v.color.trim().toLowerCase()}`;
      if (seen.has(k)) return setFormError(`لا يمكن تكرار نفس المقاس واللون: ${v.size} / ${v.color}`);
      seen.add(k);

      const row: Record<string, unknown> = {
        size: v.size.trim(),
        color: v.color.trim(),
        color_hex: v.color_hex.trim() || null,
        sku: v.sku.trim() || null,
        price_override: v.price_override === '' ? null : Number(v.price_override),
        stock_quantity: stockNum,
        is_available: v.is_available,
      };
      if (v.id) row.id = v.id;
      cleaned.push(row);
    }

    const payload: Record<string, unknown> = {
      name: name.trim(),
      category_id: Number(categoryId),
      brand_id: brandId ? Number(brandId) : null,
      description: description.trim() || null,
      price: priceNum,
      compare_at_price: compareAt && Number(compareAt) > 0 ? Number(compareAt) : null,
      images,
      variants: cleaned,
    };

    setSaving(true);
    try {
      const res = isEdit
        ? await api<{ data: Product; message?: string }>(`/agency/products/${productId}`, { method: 'PUT', body: payload })
        : await api<{ data: Product; message?: string }>('/agency/products', { method: 'POST', body: payload });
      toast(res.message || (isEdit ? 'تم تحديث المنتج بنجاح' : 'تمت إضافة المنتج بنجاح'));
      router.push('/agency/products');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذّر حفظ المنتج';
      setFormError(msg);
      toast(msg, 'error');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="card page-loading" style={{ minHeight: 220 }}>
        <span className="spinner" /> جارٍ تحميل بيانات المنتج...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="card card-pad text-center">
        <p className="mb-12">{loadError}</p>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => void loadRefs()}>
          <IconRefresh size={15} /> إعادة المحاولة
        </button>
      </div>
    );
  }

  const sizePresets = categoryId && categories.find((c) => String(c.id) === categoryId)?.slug?.includes('shoe') ? COMMON_SIZES_SHOES : COMMON_SIZES;

  return (
    <form onSubmit={submit} noValidate className="flex-col gap-20">
      {formError ? (
        <div className="alert alert-error" role="alert">
          <IconX size={18} style={{ flexShrink: 0, marginTop: 3 }} />
          <span>{formError}</span>
        </div>
      ) : null}

      {isEdit && approvalStatus === 'rejected' ? (
        <div className="alert alert-warn">
          <IconRefresh size={18} style={{ flexShrink: 0, marginTop: 3 }} />
          <span>
            <strong>المنتج مرفوض حالياً{rejectionReason ? `: ${rejectionReason}` : ''}.</strong> بعد تعديله وحفظه سيُعاد إرساله تلقائياً إلى الإدارة
            للاعتماد من جديد.
          </span>
        </div>
      ) : null}

      {isEdit && approvalStatus === 'pending' ? (
        <div className="alert alert-info">
          <IconRefresh size={18} style={{ flexShrink: 0, marginTop: 3 }} />
          <span>هذا المنتج بانتظار اعتماد الإدارة — سيظهر للزبائن بعد الموافقة عليه.</span>
        </div>
      ) : null}

      {/* ------------------------------ Basic info ------------------------------ */}
      <section className="card">
        <div className="card-head"><h2 className="card-title">المعلومات الأساسية</h2></div>
        <div className="card-body">
          <div className="field">
            <label className="label" htmlFor="pf-name">اسم المنتج <span className="req">*</span></label>
            <input id="pf-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: فستان سهرة ساتان بقصة ملفوفة" maxLength={180} required />
          </div>

          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor="pf-category">التصنيف <span className="req">*</span></label>
              <select id="pf-category" className="select" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
                <option value="">— اختاري التصنيف —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="pf-brand">الماركة (اختياري)</label>
              <select id="pf-brand" className="select" value={brandId} onChange={(e) => setBrandId(e.target.value)}>
                <option value="">— بدون ماركة —</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="pf-price">السعر (ل.س) <span className="req">*</span></label>
              <input id="pf-price" type="number" min={1} step="0.01" className="input" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="مثال: 450" required />
            </div>
            <div className="field">
              <label className="label" htmlFor="pf-compare">السعر قبل الخصم (اختياري)</label>
              <input id="pf-compare" type="number" min={0} step="0.01" className="input" value={compareAt} onChange={(e) => setCompareAt(e.target.value)} placeholder="اتركيه فارغاً إن لم يوجد خصم" />
            </div>
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label className="label" htmlFor="pf-desc">الوصف</label>
            <textarea id="pf-desc" className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="الخامة، القصة، المناسبة، تعليمات العناية..." maxLength={5000} style={{ minHeight: 110 }} />
          </div>
        </div>
      </section>

      {/* ------------------------------ Images ------------------------------ */}
      <section className="card">
        <div className="card-head">
          <h2 className="card-title">صور المنتج</h2>
          <span className="small muted">{images.length} / 8 صور — الصورة الأولى هي الرئيسية</span>
        </div>
        <div className="card-body">
          {images.length > 0 ? (
            <div className="image-thumbs mb-16">
              {images.map((img, i) => (
                <div key={`${img}-${i}`} className="thumb-item">
                  <img src={img} alt={`صورة ${i + 1}`} />
                  <button type="button" className="thumb-remove" onClick={() => removeImage(i)} aria-label="حذف الصورة">
                    <IconX size={13} />
                  </button>
                  {i === 0 ? (
                    <span className="badge badge-dark" style={{ position: 'absolute', bottom: 4, insetInlineStart: 4, fontSize: 10 }}>الرئيسية</span>
                  ) : (
                    <button
                      type="button"
                      className="badge badge-muted"
                      style={{ position: 'absolute', bottom: 4, insetInlineStart: 4, fontSize: 10, border: 'none', cursor: 'pointer' }}
                      onClick={() => makeMain(i)}
                    >
                      تعيين كرئيسية
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : null}

          <div className="flex gap-12 flex-wrap items-center">
            <label className="upload-box" style={{ margin: 0 }}>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void onPickFile(e.target.files?.[0] || null)}
                disabled={uploading}
              />
              {uploading ? <span className="spinner" style={{ width: 16, height: 16 }} /> : <IconUpload size={18} />}
              <span>{uploading ? 'جارٍ رفع الصورة...' : 'رفع صورة من الجهاز (JPG / PNG / WebP — حتى 5MB)'}</span>
            </label>
          </div>

          <div className="input-group mt-12" style={{ maxWidth: 560 }}>
            <input
              type="url"
              className="input input-sm"
              placeholder="أو الصقي رابط صورة مباشر https://..."
              value={imageUrlInput}
              onChange={(e) => setImageUrlInput(e.target.value)}
              dir="ltr"
              style={{ textAlign: 'right' }}
              aria-label="رابط صورة"
            />
            <button type="button" className="btn btn-outline btn-sm" onClick={addImageUrl}>
              <IconPlus size={15} /> إضافة الرابط
            </button>
          </div>
          <p className="hint mt-8">يُفضّل صور بأبعاد بورتريه (3:4) بخلفية فاتحة لإطلالة متناسقة مع بطاقات المنتجات.</p>
        </div>
      </section>

      {/* ------------------------------ Variants ------------------------------ */}
      <section className="card">
        <div className="card-head" style={{ flexWrap: 'wrap' }}>
          <h2 className="card-title">المقاسات والألوان والمخزون</h2>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => addRow()}>
            <IconPlus size={15} /> إضافة خيار يدوي
          </button>
        </div>
        <div className="card-body">
          {/* Bulk add by color */}
          <div className="soft-panel mb-16">
            <strong className="small">إضافة سريعة بلون واحد وعدة مقاسات:</strong>
            <div className="flex gap-8 flex-wrap mt-8" style={{ alignItems: 'flex-end' }}>
              <div className="field" style={{ margin: 0, minWidth: 130 }}>
                <label className="label" htmlFor="bulk-color">اللون</label>
                <input id="bulk-color" className="input input-sm" value={bulkColor} onChange={(e) => setBulkColor(e.target.value)} placeholder="مثال: أسود" />
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label className="label" htmlFor="bulk-hex">اللون التقريبي</label>
                <div className="color-hex-input">
                  <input id="bulk-hex" type="color" value={bulkHex} onChange={(e) => setBulkHex(e.target.value)} aria-label="اختيار اللون" />
                  <input className="input input-sm" value={bulkHex} onChange={(e) => setBulkHex(e.target.value)} dir="ltr" style={{ width: 92 }} aria-label="كود اللون" />
                </div>
              </div>
              <div className="field" style={{ margin: 0 }}>
                <label className="label" htmlFor="bulk-stock">الكمية لكل مقاس</label>
                <input id="bulk-stock" type="number" min={0} className="input input-sm" style={{ width: 90 }} value={bulkStock} onChange={(e) => setBulkStock(e.target.value)} />
              </div>
            </div>
            <div className="flex gap-8 flex-wrap mt-12" style={{ alignItems: 'center' }}>
              <span className="small muted">المقاسات:</span>
              {sizePresets.map((s) => (
                <button key={s} type="button" className={`size-btn ${bulkSizes.includes(s) ? 'is-active' : ''}`} style={{ minWidth: 44, height: 36, fontSize: 12.5 }} onClick={() => toggleBulkSize(s)} aria-pressed={bulkSizes.includes(s)}>
                  {s}
                </button>
              ))}
              <button type="button" className="btn btn-dark btn-sm" onClick={addBulkVariants}>
                <IconPlus size={15} /> إضافة المقاسات المحددة
              </button>
            </div>
          </div>

          <div className="variant-list">
            {variants.map((v, idx) => (
              <div key={v.key} className="variant-row" style={{ gridTemplateColumns: '1.1fr 1.2fr 0.9fr 0.9fr 0.8fr 0.7fr auto' }}>
                <div className="field" style={{ margin: 0 }}>
                  <label className="label" htmlFor={`v-size-${v.key}`}>المقاس <span className="req">*</span></label>
                  <input id={`v-size-${v.key}`} className="input input-sm" value={v.size} onChange={(e) => updateRow(v.key, { size: e.target.value })} placeholder="M / 38" list="size-suggestions" />
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label className="label" htmlFor={`v-color-${v.key}`}>اللون <span className="req">*</span></label>
                  <input id={`v-color-${v.key}`} className="input input-sm" value={v.color} onChange={(e) => updateRow(v.key, { color: e.target.value })} placeholder="أسود / عنابي" />
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label className="label" htmlFor={`v-hex-${v.key}`}>كود اللون</label>
                  <div className="color-hex-input">
                    <input id={`v-hex-${v.key}`} type="color" value={/^#[0-9a-fA-F]{6}$/.test(v.color_hex) ? v.color_hex : '#1c1c1c'} onChange={(e) => updateRow(v.key, { color_hex: e.target.value })} aria-label={`لون ${idx + 1}`} />
                    <input className="input input-sm" value={v.color_hex} onChange={(e) => updateRow(v.key, { color_hex: e.target.value })} dir="ltr" aria-label={`كود لون ${idx + 1}`} />
                  </div>
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label className="label" htmlFor={`v-sku-${v.key}`}>SKU (اختياري)</label>
                  <input id={`v-sku-${v.key}`} className="input input-sm" value={v.sku} onChange={(e) => updateRow(v.key, { sku: e.target.value })} placeholder="FS-001-M" dir="ltr" style={{ textAlign: 'right' }} />
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label className="label" htmlFor={`v-po-${v.key}`}>سعر خاص</label>
                  <input id={`v-po-${v.key}`} type="number" min={0} step="0.01" className="input input-sm" value={v.price_override} onChange={(e) => updateRow(v.key, { price_override: e.target.value })} placeholder="افتراضي" />
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label className="label" htmlFor={`v-qty-${v.key}`}>الكمية <span className="req">*</span></label>
                  <input id={`v-qty-${v.key}`} type="number" min={0} step={1} className="input input-sm" value={v.stock_quantity} onChange={(e) => updateRow(v.key, { stock_quantity: e.target.value })} required />
                </div>
                <div className="flex gap-8" style={{ alignItems: 'flex-end', paddingBottom: 2 }}>
                  <label className="checkbox" style={{ paddingBottom: 8 }} title="إتاحة الخيار للزبائن">
                    <input type="checkbox" checked={v.is_available} onChange={(e) => updateRow(v.key, { is_available: e.target.checked })} />
                    متوفر
                  </label>
                  <button type="button" className="btn btn-ghost btn-xs" onClick={() => duplicateRow(v)} title="إضافة مقاس آخر بنفس اللون">
                    <IconPlus size={14} />
                  </button>
                  <button type="button" className="btn btn-ghost btn-xs" style={{ color: 'var(--red)' }} onClick={() => removeRow(v.key)} disabled={variants.length <= 1} title="حذف الخيار" aria-label="حذف الخيار">
                    <IconTrash size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <datalist id="size-suggestions">
            {[...COMMON_SIZES, ...COMMON_SIZES_SHOES, 'One Size', 'Free Size'].map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <p className="hint mt-8">
            كل خيار (مقاس + لون) له كمية مستقلة ويمكن إيقافه مؤقتاً. عند حذف خيار من القائمة هنا وحفظ المنتج سيُحذف نهائياً من قاعدة البيانات.
          </p>
        </div>
      </section>

      {/* ------------------------------ Actions ------------------------------ */}
      <div className="flex gap-12 flex-wrap">
        <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
          {saving ? (
            <><span className="spinner spinner-light" style={{ width: 17, height: 17 }} /> جارٍ الحفظ...</>
          ) : (
            <><IconCheckCircle size={18} /> {isEdit ? 'حفظ التعديلات' : 'إضافة المنتج وإرساله للاعتماد'}</>
          )}
        </button>
        <Link href="/agency/products" className="btn btn-outline btn-lg">
          <IconArrowRight size={17} /> العودة إلى المنتجات
        </Link>
      </div>
    </form>
  );
}
