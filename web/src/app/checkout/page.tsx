'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { ApiError, api } from '@/lib/api';
import { formatSyp } from '@/lib/format';
import {
  CouponPreviewResponse, StoredCoupon, defaultShippingSettings, getStoredCoupon, setStoredCoupon,
} from '@/lib/coupon';
import type { Address, Order, Settings } from '@/lib/types';
import EmptyState from '@/components/EmptyState';
import {
  IconBag, IconCash, IconCheckCircle, IconClock, IconCreditCard, IconLayers, IconLock, IconMapPin, IconTag, IconTruck, IconX,
} from '@/components/Icons';

type AddressForm = { name: string; phone: string; city: string; district: string; address: string };

const EMPTY_FORM: AddressForm = { name: '', phone: '', city: '', district: '', address: '' };

export default function CheckoutPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { items, mounted, subtotal, clear } = useCart();
  const { toast } = useToast();

  const [settings, setSettings] = useState(defaultShippingSettings());
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<number | 'new'>('new');
  const [form, setForm] = useState<AddressForm>(EMPTY_FORM);
  const [saveAddress, setSaveAddress] = useState(true);
  const [addressLabel, setAddressLabel] = useState('المنزل');
  const [walletBalance, setWalletBalance] = useState(0);
  const [useWallet, setUseWallet] = useState(false);
  const [walletAmount, setWalletAmount] = useState('');
  const checkoutAttempt = useRef<{ payload: string; key: string }>();
  useEffect(() => {
    let active = true;
    setWalletBalance(0);
    setUseWallet(false);
    setWalletAmount('');
    if (user?.role === 'customer') {
      api<{ data: { balance: number } }>('/wallet')
        .then(({ data }) => { if (active) setWalletBalance(data.balance); })
        .catch(() => {});
    }
    return () => { active = false; };
  }, [user]);
  const [payment, setPayment] = useState<'cod' | 'card'>('cod');
  const [notes, setNotes] = useState('');

  const [coupon, setCoupon] = useState<StoredCoupon | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [placed, setPlaced] = useState<Order | null>(null);

  // الزبون غير المسجّل ينتقل لتسجيل الدخول ثم يعود لإتمام الطلب
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login?next=/checkout');
    }
  }, [authLoading, user, router]);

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

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    api<{ data: Address[] }>('/addresses')
      .then((res) => {
        if (cancelled) return;
        const list = res.data || [];
        setAddresses(list);
        const def = list.find((a) => a.is_default) || list[0];
        if (def) {
          setSelectedAddress(def.id);
          setForm({
            name: def.recipient_name,
            phone: def.phone,
            city: def.city,
            district: def.district || '',
            address: def.street_address,
          });
        } else {
          setSelectedAddress('new');
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user]);

  // إعادة التحقق من الكوبون عند تغيّر المجموع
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
          setCouponError('');
        } else {
          setCoupon(null);
          setStoredCoupon(null);
          setCouponError(data.message || 'لم يعد الكوبون صالحاً.');
        }
      } catch {
        /* تجاهل */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [couponCode, subtotal, mounted]);

  const discount = useMemo(() => Math.min(subtotal, coupon?.discount || 0), [subtotal, coupon]);
  const afterDiscount = Math.max(0, subtotal - discount);
  const freeShipping = afterDiscount >= settings.free_shipping_threshold;
  const shipping = freeShipping ? 0 : settings.shipping_fee;
  const total = afterDiscount + shipping;
  const walletApplied = Math.min(walletBalance, total, walletAmount ? Number(walletAmount) : total);
  const remainingForFree = Math.max(0, settings.free_shipping_threshold - afterDiscount);

  const chooseAddress = (id: number | 'new') => {
    setSelectedAddress(id);
    setFormError('');
    if (id === 'new') {
      setForm(EMPTY_FORM);
      return;
    }
    const a = addresses.find((x) => x.id === id);
    if (a) {
      setForm({
        name: a.recipient_name,
        phone: a.phone,
        city: a.city,
        district: a.district || '',
        address: a.street_address,
      });
    }
  };

  const setField = (key: keyof AddressForm, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const applyCoupon = async (e: FormEvent) => {
    e.preventDefault();
    const code = codeInput.trim();
    if (!code) {
      toast('أدخلي كود الخصم أولاً', 'info');
      return;
    }
    setCouponBusy(true);
    setCouponError('');
    try {
      const res = await api<CouponPreviewResponse>('/coupons/validate', {
        method: 'POST',
        body: { code, subtotal },
        auth: false,
      });
      const data = res.data;
      if (data.valid) {
        const next = { code: data.coupon?.code || code.toUpperCase(), discount: data.discount };
        setCoupon(next);
        setStoredCoupon(next);
        setCodeInput('');
        toast(data.message || 'تم تطبيق الكوبون');
      } else {
        setCouponError(data.message || 'كود الخصم غير صحيح أو غير فعّال.');
        toast(data.message || 'كود الخصم غير صحيح أو غير فعّال.', 'error');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'تعذّر التحقق من الكوبون';
      setCouponError(message);
      toast(message, 'error');
    } finally {
      setCouponBusy(false);
    }
  };

  const removeCoupon = () => {
    setCoupon(null);
    setStoredCoupon(null);
    setCodeInput('');
    setCouponError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError('');

    const name = form.name.trim();
    const phone = form.phone.trim();
    const city = form.city.trim();
    const address = form.address.trim();
    if (!name || !phone || !city || !address) {
      setFormError('يرجى تعبئة جميع حقول عنوان التوصيل المطلوبة (الاسم، الجوال، المدينة، العنوان).');
      toast('يرجى تعبئة بيانات التوصيل', 'error');
      return;
    }
    if (items.length === 0) {
      toast('سلتك فارغة', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        items: items.map((i) => ({ variant_id: i.variantId, quantity: i.qty })),
        payment_method: payment,
        use_wallet: useWallet,
        ...(useWallet && walletAmount ? { wallet_amount: walletAmount } : {}),
        shipping: { name, phone, city, district: form.district.trim() || null, address },
        notes: notes.trim() || null,
      };
      if (coupon) payload.coupon_code = coupon.code;
      if (selectedAddress === 'new' && saveAddress) {
        payload.save_address = true;
        payload.address_label = addressLabel.trim() || 'المنزل';
      }

      const serialized = JSON.stringify(payload);
      if (checkoutAttempt.current?.payload !== serialized) {
        const key = globalThis.crypto.randomUUID?.() || Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4))).join('-');
        checkoutAttempt.current = { payload: serialized, key };
      }
      payload.checkout_key = checkoutAttempt.current.key;
      const res = await api<{ data: Order }>('/orders', { method: 'POST', body: payload });
      setPlaced(res.data);
      clear();
      setCoupon(null);
      setStoredCoupon(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace('/login?next=/checkout');
        return;
      }
      const message = err instanceof Error ? err.message : 'تعذّر إنشاء الطلب، حاول مرة أخرى.';
      setFormError(message);
      toast(message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  /* ------------------------------ Success screen ------------------------------ */
  if (placed) {
    const childrenCount = placed.children?.length || 0;
    return (
      <div className="container">
        <nav className="breadcrumbs" aria-label="مسار التنقل">
          <Link href="/">الرئيسية</Link>
          <span className="sep">/</span>
          <Link href="/cart">السلة</Link>
          <span className="sep">/</span>
          <span>تأكيد الطلب</span>
        </nav>

        <div className="container-narrow" style={{ paddingInline: 0, paddingBottom: 30 }}>
          <div className="order-success">
            <span className="order-success-icon"><IconCheckCircle size={30} /></span>
            <h1 className="page-title" style={{ fontSize: 25 }}>شكراً لك! تم استلام طلبك بنجاح</h1>
            <p className="muted mt-8">
              رقم الطلب: <strong dir="ltr" style={{ color: 'var(--ink)' }}>{placed.order_number}</strong>
            </p>

            <div className="alert alert-warn mt-16" style={{ textAlign: 'start' }}>
              <IconClock size={19} style={{ flexShrink: 0, marginTop: 3 }} />
              <span>
                حالة الطلب الآن: <strong>قيد التأكيد من الوكالة</strong>
                <br />
                ستتواصل الوكالة لتأكيد توفر قطعك، وسنُشعرك فوراً عند أي تحديث. يمكنك إلغاء الطلب مجاناً قبل تأكيد الوكالة من صفحة الطلب.
              </span>
            </div>

            {placed.is_split && childrenCount > 0 ? (
              <div className="alert alert-info mt-12" style={{ textAlign: 'start' }}>
                <IconLayers size={19} style={{ flexShrink: 0, marginTop: 3 }} />
                <span>
                  طلبك يضم قطعاً من <strong>{childrenCount} وكالات</strong>؛ قسّمناه داخلياً إلى {childrenCount} طلبات فرعية ونتولّى تجميعها في
                  <strong> نقطة فرز واحدة</strong> وإرسالها إليك في <strong>طرد واحد</strong> برسوم شحن موحّدة.
                </span>
              </div>
            ) : null}

            <div className="info-list mt-20" style={{ textAlign: 'start', maxWidth: 520, marginInline: 'auto' }}>
              <div className="info-row">
                <span className="k">الإجمالي</span>
                <span className="v">{formatSyp(placed.total)}</span>
              </div>
              <div className="info-row">
                <span className="k">طريقة الدفع</span>
                <span className="v">{placed.payment_method_label} — {placed.payment_status_label}</span>
              </div>
              {!!placed.wallet_paid && <div className="info-row">
                <span className="k">من المحفظة</span><span className="v">{formatSyp(placed.wallet_paid)}</span>
              </div>}
              <div className="info-row">
                <span className="k">الشحن</span>
                <span className="v">{placed.shipping_total > 0 ? formatSyp(placed.shipping_total) : 'مجاني'}</span>
              </div>
              <div className="info-row">
                <span className="k">التوصيل إلى</span>
                <span className="v">
                  {placed.shipping.name} — {placed.shipping.city}{placed.shipping.district ? `، ${placed.shipping.district}` : ''}
                  <br />
                  <span className="muted" style={{ fontWeight: 400 }}>{placed.shipping.address}</span>
                </span>
              </div>
            </div>

            <div className="flex mt-24" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link href={`/account/orders/${placed.order_number}`} className="btn btn-primary btn-lg">
                تتبّع الطلب
              </Link>
              <Link href="/shop" className="btn btn-outline btn-lg">
                متابعة التسوق
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------ Guards ------------------------------ */
  if (authLoading || !user) {
    return (
      <div className="container page-loading" style={{ minHeight: '40vh' }}>
        <span className="spinner" /> جارٍ التحقق من الحساب...
      </div>
    );
  }

  if (!mounted) {
    return (
      <div className="container page-loading" style={{ minHeight: '40vh' }}>
        <span className="spinner" /> جارٍ تجهيز صفحة الدفع...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container">
        <nav className="breadcrumbs" aria-label="مسار التنقل">
          <Link href="/">الرئيسية</Link>
          <span className="sep">/</span>
          <span>إتمام الطلب</span>
        </nav>
        <div className="card section-tight" style={{ marginBottom: 30 }}>
          <EmptyState
            icon={<IconBag size={28} />}
            title="لا توجد قطع في سلتك"
            text="أضيفي القطع التي تعجبك إلى السلة ثم عودي لإتمام الطلب من صفحة واحدة."
            action={<Link href="/shop" className="btn btn-primary">تصفّح المتجر</Link>}
          />
        </div>
      </div>
    );
  }

  /* ------------------------------ Checkout form ------------------------------ */
  return (
    <div className="container">
      <nav className="breadcrumbs" aria-label="مسار التنقل">
        <Link href="/">الرئيسية</Link>
        <span className="sep">/</span>
        <Link href="/cart">السلة</Link>
        <span className="sep">/</span>
        <span>إتمام الطلب</span>
      </nav>

      <div className="page-head" style={{ paddingTop: 0 }}>
        <h1 className="page-title">إتمام الطلب</h1>
        <p className="page-sub">كل شيء في صفحة واحدة: عنوان التوصيل، طريقة الدفع، ومراجعة الطلب — بدون خطوات إضافية.</p>
      </div>

      <form onSubmit={handleSubmit} className="checkout-layout" noValidate>
        <div>
          {formError ? (
            <div className="alert alert-error mb-16" role="alert">
              <IconX size={18} style={{ flexShrink: 0, marginTop: 3 }} />
              <span>{formError}</span>
            </div>
          ) : null}

          {/* 1) Delivery address */}
          <section className="checkout-section">
            <h2><span className="step-num">1</span> عنوان التوصيل</h2>

            {addresses.length > 0 ? (
              <div className="mb-16">
                {addresses.map((a) => (
                  <label key={a.id} className={`radio-card ${selectedAddress === a.id ? 'is-active' : ''}`}>
                    <input
                      type="radio"
                      name="address_choice"
                      checked={selectedAddress === a.id}
                      onChange={() => chooseAddress(a.id)}
                    />
                    <span className="grow">
                      <span className="radio-card-title">
                        <IconMapPin size={16} />
                        {a.label || 'العنوان'}
                        {a.is_default ? <span className="badge badge-accent">افتراضي</span> : null}
                      </span>
                      <span className="radio-card-desc" style={{ display: 'block' }}>
                        {a.recipient_name} — <span dir="ltr">{a.phone}</span>
                        <br />
                        {a.city}{a.district ? `، ${a.district}` : ''} — {a.street_address}
                        {a.building_details ? ` — ${a.building_details}` : ''}
                      </span>
                    </span>
                  </label>
                ))}
                <label className={`radio-card ${selectedAddress === 'new' ? 'is-active' : ''}`}>
                  <input
                    type="radio"
                    name="address_choice"
                    checked={selectedAddress === 'new'}
                    onChange={() => chooseAddress('new')}
                  />
                  <span className="grow">
                    <span className="radio-card-title">إضافة عنوان جديد</span>
                    <span className="radio-card-desc" style={{ display: 'block' }}>أدخلي عنواناً جديداً للتوصيل — يمكنك حفظه في دفتري عناوينك للطلبات القادمة.</span>
                  </span>
                </label>
              </div>
            ) : null}

            {selectedAddress === 'new' ? (
              <>
                <div className="form-grid">
                  <div className="field">
                    <label className="label" htmlFor="ship-name">اسم المستلم <span className="req">*</span></label>
                    <input id="ship-name" className="input" value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="مثال: نورة العبدالله" autoComplete="name" required />
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="ship-phone">رقم الجوال <span className="req">*</span></label>
                    <input id="ship-phone" className="input" value={form.phone} onChange={(e) => setField('phone', e.target.value)} placeholder="05XXXXXXXX" inputMode="tel" autoComplete="tel" dir="ltr" style={{ textAlign: 'right' }} required />
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="ship-city">المدينة <span className="req">*</span></label>
                    <input id="ship-city" className="input" value={form.city} onChange={(e) => setField('city', e.target.value)} placeholder="مثال: دمشق" autoComplete="address-level2" required />
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="ship-district">الحي</label>
                    <input id="ship-district" className="input" value={form.district} onChange={(e) => setField('district', e.target.value)} placeholder="مثال: حي الملقا" />
                  </div>
                  <div className="field span-2">
                    <label className="label" htmlFor="ship-address">العنوان التفصيلي <span className="req">*</span></label>
                    <input id="ship-address" className="input" value={form.address} onChange={(e) => setField('address', e.target.value)} placeholder="الشارع، رقم المبنى، الشقة، أي علامة مميزة" autoComplete="street-address" required />
                  </div>
                </div>
                <div className="flex gap-16 flex-wrap items-start" style={{ marginTop: 2 }}>
                  <label className="checkbox">
                    <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} />
                    حفظ هذا العنوان في دفتر عناويني
                  </label>
                  {saveAddress ? (
                    <div className="flex" style={{ gap: 8 }}>
                      <span className="small muted nowrap">تسمية العنوان:</span>
                      <input className="input input-sm" style={{ width: 150 }} value={addressLabel} onChange={(e) => setAddressLabel(e.target.value)} placeholder="المنزل" aria-label="تسمية العنوان" />
                    </div>
                  ) : null}
                </div>
              </>
            ) : (
              <p className="hint">سيتم التوصيل إلى العنوان المحدد أعلاه. لاختيار عنوان آخر أو تعديل العنوان، بدّلي الاختيار إلى «إضافة عنوان جديد».</p>
            )}
          </section>

          {/* 2) Payment */}
          <section className="checkout-section">
            <h2><span className="step-num">2</span> طريقة الدفع</h2>
            <div className="pay-options" role="radiogroup" aria-label="طريقة الدفع">
              <label className={`radio-card ${payment === 'cod' ? 'is-active' : ''}`}>
                <input type="radio" name="payment" checked={payment === 'cod'} onChange={() => setPayment('cod')} />
                <span className="grow">
                  <span className="radio-card-title"><IconCash size={18} /> الدفع عند الاستلام</span>
                  <span className="radio-card-desc" style={{ display: 'block' }}>ادفعي نقداً أو بالشبكة عند استلام الطرد من المندوب.</span>
                </span>
              </label>
              <label className={`radio-card ${payment === 'card' ? 'is-active' : ''}`}>
                <input type="radio" name="payment" checked={payment === 'card'} onChange={() => setPayment('card')} />
                <span className="grow">
                  <span className="radio-card-title"><IconCreditCard size={18} /> الدفع بالبطاقة</span>
                  <span className="radio-card-desc" style={{ display: 'block' }}>مدى / فيزا / ماستركارد — دفع إلكتروني آمن (بيئة تجريبية: يُعتبر الطلب مدفوعاً فور التأكيد).</span>
                </span>
              </label>
            </div>
          </section>

          {walletBalance > 0 && (
            <section className="checkout-section">
              <label className="check-row">
                <input type="checkbox" checked={useWallet} disabled={submitting} onChange={(e) => setUseWallet(e.target.checked)} />
                استخدام رصيد المحفظة ({formatSyp(walletBalance)})
              </label>
              {useWallet && (
                <>
                  <label>المبلغ من المحفظة (اختياري)
                    <input className="input" type="number" min="0.01" step="0.01" max={Math.min(walletBalance, total).toFixed(2)}
                      value={walletAmount} onChange={(event) => setWalletAmount(event.target.value)} disabled={submitting} />
                  </label>
                  <p className="hint">من المحفظة {formatSyp(walletApplied)} · المتبقي {formatSyp(Math.max(0, total - walletApplied))}</p>
                </>
              )}
            </section>
          )}

          {/* 3) Notes */}
          <section className="checkout-section">
            <h2><span className="step-num">3</span> ملاحظات ومراجعة</h2>
            <div className="field">
              <label className="label" htmlFor="order-notes">ملاحظات الطلب (اختياري)</label>
              <textarea id="order-notes" className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="أي تعليمات للتوصيل أو تغليف الهدية..." maxLength={500} />
            </div>
            <div className="soft-panel small soft" style={{ lineHeight: 1.9 }}>
              <strong>مراجعة سريعة:</strong> عند تأكيد الطلب سيصبح حالته <strong>«قيد التأكيد من الوكالة»</strong> حتى تتأكد الوكالات من توفر
              قطعك. يمكنك إلغاء الطلب قبل تأكيد الوكالة واسترداد المبلغ المدفوع إلى المحفظة. جميع القطع تُجمع في <strong>نقطة فرز واحدة</strong> وتُرسل في <strong>طرد واحد</strong>.
            </div>
          </section>
        </div>

        {/* ------------------------------ Summary ------------------------------ */}
        <aside className="cart-summary" aria-label="ملخص الطلب">
          <h2>ملخص الطلب</h2>

          <div className="order-lines">
            {items.map((item) => (
              <div key={item.variantId} className="order-line">
                <div className="order-line-img">
                  {item.image ? <img src={item.image} alt={item.name} /> : null}
                </div>
                <div className="grow">
                  <div className="order-line-name clamp-1">{item.name}</div>
                  <div className="order-line-meta">{item.color} • {item.size} • الكمية {item.qty}</div>
                </div>
                <strong className="nowrap small">{formatSyp(item.price * item.qty)}</strong>
              </div>
            ))}
          </div>

          <hr className="divider" />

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
            <span className="v">{freeShipping ? 'مجاني' : formatSyp(shipping)}</span>
          </div>
          {!freeShipping ? (
            <p className="hint flex" style={{ gap: 6, marginTop: 2 }}>
              <IconTruck size={14} /> أضيفي {formatSyp(remainingForFree)} للحصول على الشحن المجاني
            </p>
          ) : (
            <p className="hint" style={{ color: 'var(--green)', fontWeight: 600, marginTop: 2 }}>تم تفعيل الشحن المجاني لهذا الطلب</p>
          )}

          {coupon ? (
            <div className="coupon-applied" style={{ marginTop: 10 }}>
              <span className="flex" style={{ gap: 7 }}>
                <IconTag size={16} />
                الكوبون <strong dir="ltr">{coupon.code}</strong> مفعّل
              </span>
              <button type="button" className="link-btn danger" onClick={removeCoupon} aria-label="إزالة الكوبون">
                <IconX size={16} />
              </button>
            </div>
          ) : (
            <div className="mt-12">
              <div className="coupon-row">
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
                <button type="button" className="btn btn-outline btn-sm" onClick={(e) => void applyCoupon(e)} disabled={couponBusy}>
                  {couponBusy ? <span className="spinner" style={{ width: 15, height: 15 }} /> : 'تطبيق'}
                </button>
              </div>
              {couponError ? <div className="error-text mb-8">{couponError}</div> : null}
            </div>
          )}

          <div className="summary-total">
            <span>الإجمالي</span>
            <span className="v">{formatSyp(total)}</span>
          </div>
          <p className="hint">شامل ضريبة القيمة المضافة.</p>

          <button type="submit" className="btn btn-primary btn-lg btn-block mt-16" disabled={submitting}>
            {submitting ? (
              <>
                <span className="spinner spinner-light" style={{ width: 17, height: 17 }} /> جارٍ تأكيد الطلب...
              </>
            ) : (
              <>
                <IconLock size={17} /> تأكيد الطلب
              </>
            )}
          </button>
          {formError ? <div className="error-text mt-8">{formError}</div> : null}

          <div className="cart-note">
            بتأكيدك الطلب أنت توافقين على سياسة الاستبدال والإرجاع. جميع الأسعار بالليرة السورية الجديدة.
          </div>
        </aside>
      </form>
    </div>
  );
}
