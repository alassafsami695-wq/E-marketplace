'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { Product } from '@/lib/types';
import { discountPercent, formatSyp } from '@/lib/format';
import { useFavorites } from '@/context/FavoritesContext';
import { useToast } from '@/context/ToastContext';

function MSIcon({ name, style, className = '' }: { name: string; style?: React.CSSProperties; className?: string }) {
  return <span className={`material-symbols-outlined ${className}`.trim()} style={style} aria-hidden="true">{name}</span>;
}

export default function ProductCard({ product }: { product: Product }) {
  const { isFavorite, toggle } = useFavorites();
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname() || '/';

  const favorite = isFavorite(product.id);
  const price = product.min_price && product.min_price !== product.price ? product.min_price : product.price;
  const off = discountPercent(price, product.compare_at_price);
  const image = product.images?.[0];
  const out = !product.in_stock;

  const onHeart = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const res = await toggle(product.id);
    if (res.authRequired) {
      toast('سجّل الدخول لحفظ مفضلتك ومزامنتها على جميع أجهزتك', 'info');
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (res.ok) toast(res.favorited ? 'تمت الإضافة إلى المفضلة' : 'تمت الإزالة من المفضلة');
  };

  return (
    <article className={`kh-product-card ${out ? 'is-out' : ''}`} style={{ height: '100%', borderRadius: 8, background: '#FFFFFF', border: '1px solid #DEBFC0', padding: 16, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16, opacity: out ? 0.72 : 1 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ position: 'relative', borderRadius: 4, overflow: 'hidden', background: '#EFEEEB', aspectRatio: '3 / 4' }}>
          <Link href={`/product/${product.slug}`} aria-label={product.name} style={{ display: 'block', width: '100%', height: '100%' }}>
            {image ? (
              <img src={image} alt={product.name} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            ) : (
              <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', fontFamily: "'Readex Pro',serif", fontSize: 28, color: '#8B7171' }}>
                {product.brand?.name || 'خَيْط'}
              </div>
            )}
          </Link>

          {out ? (
            <div style={{ position: 'absolute', top: 10, right: 10 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', padding: '5px 10px', borderRadius: 999, background: '#574142', color: '#fff', fontSize: 12, fontWeight: 600 }}>نفدت الكمية</span>
            </div>
          ) : off ? (
            <div style={{ position: 'absolute', top: 10, right: 10 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', padding: '5px 10px', borderRadius: 999, background: '#885200', color: '#FFFFFF', fontSize: 12, fontWeight: 600 }}>خصم {off}%</span>
            </div>
          ) : null}

          <button
            type="button"
            onClick={onHeart}
            aria-label={favorite ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
            aria-pressed={favorite}
            style={{ position: 'absolute', top: 10, left: 10, width: 36, height: 36, borderRadius: 999, background: '#FFFFFF', color: favorite ? '#7E0F26' : '#1A1C1A', border: '1px solid #DEBFC0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
          >
            <MSIcon name="favorite" style={{ fontSize: 20, fontVariationSettings: favorite ? "'FILL' 1" : "'FILL' 0" }} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 500, color: '#574142' }}>{product.brand?.name || product.store?.name || 'خَيْط'}</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12, color: '#574142' }}>
              <MSIcon name="star" style={{ fontSize: 16, color: '#D4892A', fontVariationSettings: "'FILL' 1" }} />
              4.8
            </span>
          </div>
          <Link href={`/product/${product.slug}`} style={{ textDecoration: 'none' }}>
            <h3 style={{ margin: 0, fontSize: 16, lineHeight: 1.6, fontWeight: 600, color: '#1A1C1A', fontFamily: "'IBM Plex Sans Arabic', sans-serif", display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{product.name}</h3>
          </Link>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 4 }}>
            <span style={{ fontFamily: "'Readex Pro','IBM Plex Sans Arabic',sans-serif", fontSize: 20, fontWeight: 700, color: '#7E0F26' }}>{formatSyp(price)}</span>
            {product.compare_at_price && product.compare_at_price > price ? (
              <span style={{ fontSize: 14, color: '#8B7171', textDecoration: 'line-through' }}>{formatSyp(product.compare_at_price)}</span>
            ) : null}
          </div>
        </div>
      </div>

      <div style={{ paddingTop: 10, borderTop: '1px solid #DEBFC0' }}>
        <Link href={`/product/${product.slug}`} style={{ width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '11px 16px', borderRadius: 8, background: '#7E0F26', color: '#FFFFFF', textDecoration: 'none', fontSize: 14, fontWeight: 600 }}>
          <MSIcon name="shopping_bag" style={{ fontSize: 20 }} />
          <span>{out ? 'عرض المنتج' : 'تسوق الآن'}</span>
        </Link>
      </div>
    </article>
  );
}
