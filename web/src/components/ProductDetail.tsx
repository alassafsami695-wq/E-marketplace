'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { Product, Variant } from '@/lib/types';
import { discountPercent, formatSyp } from '@/lib/format';
import { useCart } from '@/context/CartContext';
import { useFavorites } from '@/context/FavoritesContext';
import { useToast } from '@/context/ToastContext';
import {
  IconBag, IconCheck, IconClock, IconHeart, IconLayers, IconMinus, IconPlus, IconReturn, IconShield, IconTruck,
} from '@/components/Icons';

function uniqueSizes(list: Variant[]): string[] {
  const out: string[] = [];
  list.forEach((v) => {
    if (!out.includes(v.size)) out.push(v.size);
  });
  return out;
}

export default function ProductDetail({
  product,
  policy,
  shippingFee,
  freeThreshold,
  whatsappNumber,
}: {
  product: Product;
  policy: string;
  shippingFee: number;
  freeThreshold: number;
  whatsappNumber?: string;
}) {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const { add } = useCart();
  const { toast } = useToast();
  const { isFavorite, toggle } = useFavorites();

  const variants = useMemo(() => product.variants || [], [product.variants]);
  const images = product.images || [];

  const defaultColor = useMemo(() => {
    const v = variants.find((x) => x.is_purchasable) || variants[0];
    return v?.color || '';
  }, [variants]);

  const defaultSizeFor = (colorName: string, currentSize?: string): string => {
    const list = variants.filter((v) => v.color === colorName);
    if (currentSize && list.some((v) => v.size === currentSize && v.is_purchasable)) return currentSize;
    return (list.find((v) => v.is_purchasable) || list[0])?.size || '';
  };

  const [color, setColor] = useState(defaultColor);
  const [size, setSize] = useState(() => defaultSizeFor(defaultColor));
  const [qty, setQty] = useState(1);
  const [imgIndex, setImgIndex] = useState(0);

  // الألوان المتوفرة مع تمثيلها اللوني (من المتغيرات أو من ملخص المنتج)
  const colors = useMemo(() => {
    const map = new Map<string, string | null | undefined>();
    variants.forEach((v) => {
      if (!map.has(v.color)) map.set(v.color, v.color_hex);
    });
    product.available_colors?.forEach((c) => {
      if (!map.has(c.name)) map.set(c.name, c.hex);
    });
    return Array.from(map.entries()).map(([name, hex]) => ({
      name,
      hex: hex || '#c9bfb2',
      inStock: variants.some((v) => v.color === name && v.is_purchasable),
    }));
  }, [variants, product.available_colors]);

  const colorVariants = useMemo(() => variants.filter((v) => v.color === color), [variants, color]);
  const sizes = useMemo(() => uniqueSizes(colorVariants), [colorVariants]);
  const variant = colorVariants.find((v) => v.size === size) || null;

  const unitPrice = variant?.price_override ?? product.price;
  const compareAt = product.compare_at_price;
  const off = discountPercent(unitPrice, compareAt);
  const stock = variant?.stock_quantity ?? 0;
  const purchasable = Boolean(variant?.is_purchasable);
  const favorite = isFavorite(product.id);

  const availClass = !purchasable ? 'is-out' : stock <= 3 ? 'is-low' : 'is-ok';
  const availText = !variant
    ? 'اختاري المقاس واللون لعرض التوفر'
    : !variant.is_available
      ? 'غير متوفر حالياً — أوقفت الوكالة هذا الخيار مؤقتاً'
      : stock <= 0
        ? 'نفدت الكمية — جرّبي مقاساً أو لوناً آخر'
        : stock <= 3
          ? `متبقي ${stock} فقط — اطلبيه الآن`
          : 'متوفر — جاهز للطلب';

  const changeColor = (nextColor: string) => {
    setColor(nextColor);
    setQty(1);
    setSize((prev) => defaultSizeFor(nextColor, prev));
  };

  const changeSize = (nextSize: string) => {
    setSize(nextSize);
    setQty(1);
  };

  const handleAdd = (goToCart = false) => {
    if (!variant || !purchasable) {
      toast('يرجى اختيار مقاس ولون متوفرين أولاً', 'error');
      return;
    }
    add(
      {
        variantId: variant.id,
        productId: product.id,
        slug: product.slug,
        name: product.name,
        brand: product.brand?.name || '',
        image: images[0] || '',
        size: variant.size,
        color: variant.color,
        price: unitPrice,
        maxStock: variant.stock_quantity,
        storeName: product.store?.name,
      },
      Math.min(qty, variant.stock_quantity)
    );
    if (goToCart) router.push('/cart');
  };

  const handleFavorite = async () => {
    const res = await toggle(product.id);
    if (res.authRequired) {
      toast('سجّل الدخول لحفظ مفضلتك ومزامنتها على جميع أجهزتك', 'info');
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (res.ok) toast(res.favorited ? 'تمت الإضافة إلى المفضلة' : 'تمت الإزالة من المفضلة');
  };

  const stepQty = (delta: number) => {
    setQty((q) => {
      const max = Math.max(1, Math.min(stock || 1, 20));
      return Math.min(max, Math.max(1, q + delta));
    });
  };

  return (
    <>
      <div className="pdp">
        {/* ------------------------------ Gallery ------------------------------ */}
        <div className="gallery">
          {images.length > 1 && (
            <div className="gallery-thumbs">
              {images.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  className={`gallery-thumb ${i === imgIndex ? 'is-active' : ''}`}
                  onClick={() => setImgIndex(i)}
                  aria-label={`عرض الصورة ${i + 1}`}
                >
                  <img src={img} alt={`${product.name} — صورة ${i + 1}`} />
                </button>
              ))}
            </div>
          )}

          <div className="gallery-main">
            {images[imgIndex] || images[0] ? (
              <img src={images[imgIndex] || images[0]} alt={`${product.name}${product.brand ? ' — ' + product.brand.name : ''}`} />
            ) : (
              <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', fontFamily: 'Georgia, serif', fontSize: 64, color: '#c2b5a5' }}>
                {product.brand?.name || 'FS'}
              </div>
            )}
            {off ? <span className="product-flag">خصم {off}%</span> : null}
          </div>
        </div>

        {/* ------------------------------ Info ------------------------------ */}
        <div className="pdp-info">
          <div className="flex gap-8 flex-wrap">
            {product.brand && (
              <Link href={`/brands/${product.brand.slug}`} className="pdp-brand">
                {product.brand.name}
              </Link>
            )}
            {product.category && (
              <>
                <span className="muted">•</span>
                <Link href={`/category/${product.category.slug}`} className="small muted">{product.category.name}</Link>
              </>
            )}
          </div>

          <h1 className="pdp-title">{product.name}</h1>

          <div className="pdp-price">
            <span className="price-now">{formatSyp(unitPrice)}</span>
            {compareAt && compareAt > unitPrice ? <span className="price-was">{formatSyp(compareAt)}</span> : null}
            {off ? <span className="price-off">وفّري {off}%</span> : null}
          </div>

          {product.description ? (
            <p className="pdp-desc clamp-2" style={{ marginTop: 10 }}>{product.description}</p>
          ) : null}

          {/* Color selection */}
          {colors.length > 0 && (
            <div className="option-group">
              <div className="option-label">
                <span style={{ color: 'var(--ink)' }}>اللون</span>
                <span>{color || 'اختاري اللون'}</span>
              </div>
              <div className="swatches" role="group" aria-label="اختيار اللون">
                {colors.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    className={`swatch ${color === c.name ? 'is-active' : ''} ${!c.inStock ? 'is-out' : ''}`}
                    onClick={() => changeColor(c.name)}
                    aria-pressed={color === c.name}
                  >
                    <span className="swatch-dot" style={{ background: c.hex }} />
                    <span className="swatch-name">{c.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size selection */}
          {sizes.length > 0 && (
            <div className="option-group">
              <div className="option-label">
                <span style={{ color: 'var(--ink)' }}>المقاس</span>
                <span>المقاسات غير المتوفرة تظهر مشطوبة</span>
              </div>
              <div className="sizes" role="group" aria-label="اختيار المقاس">
                {sizes.map((s) => {
                  const v = colorVariants.find((x) => x.size === s);
                  const out = !v || !v.is_purchasable;
                  return (
                    <button
                      key={s}
                      type="button"
                      className={`size-btn ${size === s ? 'is-active' : ''} ${out ? 'is-out' : ''}`}
                      onClick={() => changeSize(s)}
                      aria-pressed={size === s}
                      title={out ? 'غير متوفر حالياً' : `متوفر — ${v?.stock_quantity} قطعة`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Instant availability */}
          <div className={`availability ${availClass}`} role="status" aria-live="polite">
            {availText}
          </div>

          {/* Quantity + Add to cart */}
          <div className="pdp-actions">
            <button type="button" className="btn btn-primary" onClick={() => handleAdd(false)} disabled={!purchasable}>
              <IconBag size={19} />
              {purchasable ? 'أضف إلى السلة' : 'غير متوفر حالياً'}
            </button>
            <div className="qty" aria-label="الكمية">
              <button type="button" className="qty-btn" onClick={() => stepQty(-1)} disabled={qty <= 1} aria-label="تقليل الكمية">
                <IconMinus size={15} />
              </button>
              <span className="qty-val">{qty}</span>
              <button type="button" className="qty-btn" onClick={() => stepQty(1)} disabled={!purchasable || qty >= Math.min(stock, 20)} aria-label="زيادة الكمية">
                <IconPlus size={15} />
              </button>
            </div>
            <button
              type="button"
              className={`btn btn-outline ${favorite ? 'is-fav' : ''}`}
              onClick={() => void handleFavorite()}
              aria-label={favorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
              aria-pressed={favorite}
              style={favorite ? { color: 'var(--accent)', borderColor: 'var(--accent)' } : undefined}
            >
              <IconHeart size={19} filled={favorite} />
            </button>
          </div>

          {whatsappNumber ? (
            <a
              className="btn btn-outline"
              style={{ marginTop: 10, width: '100%', justifyContent: 'center' }}
              href={`https://wa.me/${whatsappNumber.replace(/[^\d]/g, '')}?text=${encodeURIComponent(`مرحباً، أريد الاستفسار عن: ${product.name}${size ? ` - المقاس: ${size}` : ''}${color ? ` - اللون: ${color}` : ''}\n${typeof window !== 'undefined' ? window.location.href : ''}`)}`}
              target="_blank"
              rel="noreferrer"
            >
              استفسار سريع عبر واتساب
            </a>
          ) : null}

          {/* How ordering works */}
          <div className="pdp-notes">
            <div className="pdp-note">
              <IconClock size={18} />
              <span>
                <strong>قيد التأكيد من الوكالة:</strong> يبقى طلبك «قيد التأكيد من الوكالة» حتى تؤكد الوكالة توفر القطعة،
                ولا يُخصم منك شيء قبل ذلك.
              </span>
            </div>
            <div className="pdp-note">
              <IconLayers size={18} />
              <span>
                <strong>طرد واحد مهما تعددت الوكالات:</strong> نجمع قطعك من مختلف الوكالات في نقطة فرز واحدة ونرسلها في طرد واحد.
              </span>
            </div>
            <div className="pdp-note">
              <IconTruck size={18} />
              <span>
                <strong>شحن موحّد:</strong> {formatSyp(shippingFee)} لجميع الطلبات، ومجاني للطلبات فوق {formatSyp(freeThreshold)}.
              </span>
            </div>
            <div className="pdp-note">
              <IconShield size={18} />
              <span>
                <strong>ادفعي بثقة:</strong> الدفع عند الاستلام أو بالبطاقة، وإمكانية إلغاء الطلب مجاناً قبل تأكيد الوكالة.
              </span>
            </div>
          </div>

          {/* Exchange & return policy */}
          <div className="policy-card">
            <h3><IconReturn size={18} /> سياسة الاستبدال والإرجاع</h3>
            <p>{policy || 'يمكنك طلب استبدال المقاس أو الإرجاع خلال 3 أيام من الاستلام بشرط بقاء القطعة بحالتها الأصلية.'}</p>
            <div className="policy-steps">
              <span><b>1</b> اطلبي الاستبدال من «طلباتي» بعد الاستلام</span>
              <span><b>2</b> توافق الوكالة وتؤكد توفر المقاس الجديد</span>
              <span><b>3</b> نستلم القطعة ونرسل البديلة في نفس الطرد</span>
            </div>
          </div>

          {product.store && (
            <div className="flex gap-8 mt-16 small muted" style={{ flexWrap: 'wrap' }}>
              <IconCheck size={15} />
              <span>تُشرف على القطعة وكالة <strong style={{ color: 'var(--ink-soft)' }}>{product.store.name}</strong>{product.store.city ? ` — ${product.store.city}` : ''}</span>
            </div>
          )}
        </div>
      </div>

      {/* Sticky add-to-cart bar (mobile thumb zone) */}
      <div className="sticky-buy">
        <div className="sticky-buy-info">
          <strong>{formatSyp(unitPrice)}</strong>
          <span className={availClass === 'is-out' ? '' : 'muted'} style={availClass === 'is-out' ? { color: 'var(--red)' } : undefined}>
            {!variant ? 'اختاري المقاس' : !purchasable ? 'غير متوفر' : stock <= 3 ? `متبقي ${stock} فقط` : `${color} • ${size}`}
          </span>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => handleAdd(false)} disabled={!purchasable}>
          <IconBag size={18} />
          {purchasable ? 'أضف إلى السلة' : 'غير متوفر'}
        </button>
      </div>
    </>
  );
}
