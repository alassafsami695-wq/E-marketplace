'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { api } from '@/lib/api';
import { formatSyp } from '@/lib/format';
import {
  CouponPreviewResponse, StoredCoupon, defaultShippingSettings, getStoredCoupon, setStoredCoupon,
} from '@/lib/coupon';
import type { Settings } from '@/lib/types';
import EmptyState from '@/components/EmptyState';
import {
  IconBag, IconCheck, IconLock, IconMinus, IconPlus, IconTag, IconTrash, IconTruck, IconX,
} from '@/components/Icons';

export default function CartPage() {
  const router = useRouter();
  const { items, mounted, subtotal, count, setQty, remove, clear } = useCart();
  const { toast } = useToast();

  const [settings, setSettings] = useState(defaultShippingSettings());
  const [coupon, setCoupon] = useState<StoredCoupon | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState('');

  useEffect(() => {
    setCoupon(getStoredCoupon());
    api<{ data: Settings }>('/settings/public', { auth: false })
      .then((res) => {
        setSettings({
          shipping_fee: Number(res.data?.shipping_fee ?? 25),
          free_shipping_threshold: Number(res.data?.free_shipping_threshold ?? 500),
        });
      })
      .catch(() => undefined);
  }, []);

  const validateCouponCode = useCallback(
    async (code: string, silent = false): Promise<{ valid: boolean; discount: number; message: string }> => {
      try {
        const res = await api<CouponPreviewResponse>('/coupons/validate', {
          method: 'POST',
          body: { code, subtotal },
          auth: false,
        });
        const data = res.data;
        if (data.valid) {
          setStoredCoupon({ code: data.coupon?.code || code.toUpperCase(), discount: data.discount });
          setCoupon({ code: data.coupon?.code || code.toUpperCase(), discount: data.discount });
          setCouponError('');
          if (!silent) toast(data.message || 'تم تطبيق الكوبون');
        } else {
          setCoupon(null);
          setStoredCoupon(null);
          setCouponError(data.message || 'كود الخصم غير صحيح أو غير فعّال.');
          if (!silent) toast(data.message || 'كود الخصم غير صحيح أو غير فعّال.', 'error');
        }
        return data;
      } catch (e) {
        const message = e instanceof Error ? e.message : 'تعذّر التحقق من الكوبون';
        setCouponError(message);
        if (!silent) toast(message, 'error');
        return { valid: false, discount: 0, message };
      }
    },
    [subtotal, toast]
  );

  // إعادة التحقق من الكوبون عند تغيّر محتوى السلة
  const couponCode = coupon?.code;
  useEffect(() => {
    if (!mounted || !couponCode || subtotal <= 0) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await api<CouponPreviewResponse>('/coupons/validate', {
          method: 'POST',
          body: { code: couponCode, subtotal },
          auth: false,
        });
        if (cancelled) return;
        const data = res.data;
        if (data.valid) {
          setCoupon((prev) => {
            if (prev && prev.code === couponCode && Math.abs(prev.discount - data.discount) < 0.001) return prev;
            const next = { code: data.coupon?.code || couponCode, discount: data.discount };
            setStoredCoupon(next);
            return next;
          });
        } else {
          setCoupon(null);
          setStoredCoupon(null);
          setCouponError(data.message || 'لم يعد الكوبون صالحاً.');
        }
      } catch {
        /* تجاهل أخطاء الشبكة المؤقتة */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [couponCode, subtotal, mounted]);

  const discount = useMemo(() => Math.min(subtotal, coupon?.discount || 0), [subtotal, coupon]);
  const afterDiscount = Math.max(0, subtotal - discount);
  const freeShipping = afterDiscount >= settings.free_shipping_threshold;
  const shipping = items.length === 0 ? 0 : freeShipping ? 0 : settings.shipping_fee;
  const total = afterDiscount + shipping;
  const remainingForFree = Math.max(0, settings.free_shipping_threshold - afterDiscount);
  const freeProgress = Math.min(100, Math.round((afterDiscount / Math.max(1, settings.free_shipping_threshold)) * 100));

  const applyCoupon = async (e: FormEvent) => {
    e.preventDefault();
    const code = codeInput.trim();
    if (!code) {
      toast('أدخلي كود الخصم أولاً', 'info');
      return;
    }
    setCouponBusy(true);
    setCouponError('');
    await validateCouponCode(code, false);
    setCouponBusy(false);
  };

  const removeCoupon = () => {
    setCoupon(null);
    setStoredCoupon(null);
    setCodeInput('');
    setCouponError('');
    toast('تمت إزالة الكوبون', 'info');
  };

  const handleRemoveItem = (variantId: number, name: string) => {
    remove(variantId);
    toast(`تمت إزالة «${name}» من السلة`, 'info');
  };

  if (!mounted) {
    return (
      <div className="container page-loading" style={{ minHeight: '40vh' }}>
        <span className="spinner" /> جارٍ تحميل السلة...
      </div>
    );
  }

  return (
    <div className="container">
      <nav className="breadcrumbs" aria-label="مسار التنقل">
        <Link href="/">الرئيسية</Link>
        <span className="sep">/</span>
        <span>سلة التسوق</span>
      </nav>

      <div className="page-head" style={{ paddingTop: 0 }}>
        <h1 className="page-title">سلة التسوق {count > 0 ? <span className="muted" style={{ fontSize: 16, fontWeight: 500 }}>({count} قطعة)</span> : null}</h1>
        <p className="page-sub">راجعي قطعك قبل إتمام الطلب — يمكنك تعديل الكميات أو إزالة ما لا يناسبك.</p>
      </div>

      {items.length === 0 ? (
        <div className="card section-tight" style={{ marginBottom: 30 }}>
          <EmptyState
            icon={<IconBag size={28} />}
            title="سلتك فارغة حالياً"
            text="اكتشفي أحدث القطع من أرقى الماركات والوكالات وأضيفي ما يعجبك إلى السلة."
            action={
              <Link href="/shop" className="btn btn-primary">
                تصفّح المتجر
              </Link>
            }
          />
        </div>
      ) : (
        <div className="cart-layout">
          {/* ------------------------------ Items ------------------------------ */}
          <div>
            <div className="cart-items">
              {items.map((item) => (
                <div key={item.variantId} className="cart-item">
                  <Link href={`/product/${item.slug}`} className="cart-item-img" aria-label={item.name}>
                    {item.image ? (
                      <img src={item.image} alt={item.name} />
                    ) : (
                      <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', fontFamily: 'Georgia, serif', color: '#b3a798' }}>
                        {item.brand || 'FS'}
                      </div>
                    )}
                  </Link>

                  <div className="cart-item-info">
                    {item.brand ? <div className="cart-item-brand">{item.brand}</div> : null}
                    <Link href={`/product/${item.slug}`} className="cart-item-name" style={{ display: 'block' }}>{item.name}</Link>
                    <div className="cart-item-meta">
                      <span>اللون: <strong style={{ color: 'var(--ink-soft)' }}>{item.color}</strong></span>
                      <span>المقاس: <strong style={{ color: 'var(--ink-soft)' }}>{item.size}</strong></span>
                      {item.storeName ? <span>الوكالة: {item.storeName}</span> : null}
                    </div>
                    <div className="cart-item-meta">
                      <span>سعر القطعة: {formatSyp(item.price)}</span>
                      {item.qty >= item.maxStock ? (
                        <span style={{ color: 'var(--amber)', fontWeight: 600 }}>الكمية القصوى المتاحة: {item.maxStock}</span>
                      ) : null}
                    </div>
                  </div>

                  <div className="cart-item-side">
                    <span className="cart-item-price">{formatSyp(item.price * item.qty)}</span>
                    <div className="qty" aria-label={`كمية ${item.name}`}>
                      <button type="button" className="qty-btn" onClick={() => setQty(item.variantId, item.qty - 1)} disabled={item.qty <= 1} aria-label="تقليل الكمية">
                        <IconMinus size={14} />
                      </button>
                      <span className="qty-val">{item.qty}</span>
                      <button type="button" className="qty-btn" onClick={() => setQty(item.variantId, item.qty + 1)} disabled={item.qty >= item.maxStock} aria-label="زيادة الكمية">
                        <IconPlus size={14} />
                      </button>
                    </div>
                    <button type="button" className="link-btn danger small flex" style={{ gap: 5 }} onClick={() => handleRemoveItem(item.variantId, item.name)}>
                      <IconTrash size={15} /> إزالة
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex-between mt-16" style={{ flexWrap: 'wrap' }}>
              <Link href="/shop" className="link-more">
                متابعة التسوق
              </Link>
              <button
                type="button"
                className="link-btn danger small"
                onClick={() => {
                  if (window.confirm('هل تريدين إفراغ السلة بالكامل؟')) {
                    clear();
                    toast('تم إفراغ السلة', 'info');
                  }
                }}
              >
                إفراغ السلة
              </button>
            </div>

            <div className="soft-panel mt-16 small soft" style={{ lineHeight: 1.9 }}>
              <strong>ملاحظة عن الطلبات المقسّمة:</strong> إذا احتوت سلتك على قطع من أكثر من وكالة، سنقسم الطلب داخلياً بين الوكالات
              ونتولّى تجميعها في <strong>نقطة فرز واحدة</strong> وإرسالها إليك في <strong>طرد واحد</strong> برسوم الشحن الموضحة أعلاه.
            </div>
          </div>

          {/* ------------------------------ Summary ------------------------------ */}
          <aside className="cart-summary" aria-label="ملخص الطلب">
            <h2>ملخص الطلب</h2>

            <div className="summary-row">
              <span>المجموع الفرعي</span>
              <span className="v">{formatSyp(subtotal)}</span>
            </div>
            {discount > 0 ? (
              <div className="summary-row discount">
                <span>الخصم ({coupon?.code})</span>
                <span className="v" style={{ color: 'var(--green)' }}>− {formatSyp(discount)}</span>
              </div>
            ) : null}
            <div className="summary-row">
              <span>الشحن الموحّد</span>
              <span className="v">{shipping === 0 ? 'مجاني' : formatSyp(shipping)}</span>
            </div>

            {freeShipping ? (
              <div className="alert alert-success mt-8" style={{ padding: '9px 12px' }}>
                <IconCheck size={17} />
                <span>رائع! حصلت على <strong>الشحن المجاني</strong> لهذا الطلب.</span>
              </div>
            ) : (
              <div className="mt-8">
                <div className="flex-between small">
                  <span className="muted">أضيفي <strong style={{ color: 'var(--ink)' }}>{formatSyp(remainingForFree)}</strong> للحصول على الشحن المجاني</span>
                  <IconTruck size={16} />
                </div>
                <div className="progress-bar"><span style={{ width: `${freeProgress}%` }} /></div>
              </div>
            )}

            <hr className="divider" />

            {/* Coupon */}
            {coupon ? (
              <div className="coupon-applied">
                <span className="flex" style={{ gap: 7 }}>
                  <IconTag size={16} />
                  تم تطبيق الكوبون <strong dir="ltr">{coupon.code}</strong>
                </span>
                <button type="button" className="link-btn danger" onClick={removeCoupon} aria-label="إزالة الكوبون">
                  <IconX size={16} />
                </button>
              </div>
            ) : (
              <form onSubmit={applyCoupon} className="coupon-row">
                <input
                  type="text"
                  className="input input-sm"
                  placeholder="كود الخصم (مثال: WELCOME10)"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  aria-label="كود الخصم"
                  dir="ltr"
                  style={{ textAlign: 'right' }}
                />
                <button type="submit" className="btn btn-outline btn-sm" disabled={couponBusy}>
                  {couponBusy ? <span className="spinner" style={{ width: 15, height: 15 }} /> : 'تطبيق'}
                </button>
              </form>
            )}
            {couponError ? <div className="error-text mb-12">{couponError}</div> : null}

            <div className="summary-total">
              <span>الإجمالي</span>
              <span className="v">{formatSyp(total)}</span>
            </div>
            <p className="hint">شامل ضريبة القيمة المضافة. لا تُخصم أي مبالغ قبل تأكيد الوكالات توفر القطع.</p>

            <button type="button" className="btn btn-primary btn-lg btn-block mt-16" onClick={() => router.push('/checkout')}>
              <IconLock size={17} />
              إتمام الطلب
            </button>

            <div className="cart-note">
              <strong>ماذا يحدث بعد الطلب؟</strong>
              <br />
              يبقى الطلب «قيد التأكيد من الوكالة» حتى تتأكد الوكالة من توفر القطع، ثم نجهّزها ونرسلها في طرد واحد. يمكنك إلغاء الطلب
              مجاناً قبل تأكيد الوكالة.
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
