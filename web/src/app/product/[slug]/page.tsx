import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { serverGet, serverGetSafe } from '@/lib/server';
import type { Product, Settings } from '@/lib/types';
import MarketplaceReviews from '@/components/MarketplaceReviews';
import type { SellerTrust } from '@/lib/types';
import ProductDetail from '@/components/ProductDetail';
import ProductCard from '@/components/ProductCard';
import ApiDown from '@/components/ApiDown';
import { IconShield, IconTruck, IconLayers } from '@/components/Icons';

export const revalidate = 60;

interface ProductPageData {
  product: Product;
  related: Product[];
  seller_trust?: SellerTrust | null;
  size_exchange_policy: string;
}

interface Props {
  params: { slug: string };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const res = await serverGet<{ data: ProductPageData }>(`/products/${encodeURIComponent(params.slug)}`, 60);
  const product = res?.data?.product;
  if (!product) return { title: 'المنتج' };
  const price = product.min_price ?? product.price;
  const description =
    (product.description ? product.description.slice(0, 155) : '') ||
    `اشتري ${product.name}${product.brand ? ' من ' + product.brand.name : ''} بسعر ${price} ل.س مع تأكيد التوفر قبل الشحن وشحن موحّد.`;
  return {
    title: `${product.name}${product.brand ? ' — ' + product.brand.name : ''}`,
    description,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      title: `${product.name} | وساطة الأزياء`,
      description,
      type: 'website',
      images: product.images?.length ? [product.images[0]] : undefined,
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const [res, settingsRes] = await Promise.all([
    serverGetSafe<{ data: ProductPageData }>(`/products/${encodeURIComponent(params.slug)}`, 60),
    serverGet<{ data: Settings }>('/settings/public', 300),
  ]);

  if (res.status === 0) return <ApiDown />;
  if (!res.ok || !res.json?.data?.product) notFound();

  const { product, related, size_exchange_policy, seller_trust } = res.json.data;
  const settings = settingsRes?.data;
  const shippingFee = Number(settings?.shipping_fee ?? 25);
  const freeThreshold = Number(settings?.free_shipping_threshold ?? 500);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description || undefined,
    image: product.images?.length ? product.images : undefined,
    sku: product.variants?.[0]?.sku || `FS-${product.id}`,
    brand: product.brand ? { '@type': 'Brand', name: product.brand.name } : undefined,
    category: product.category?.name,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'SYP',
      price: product.min_price ?? product.price,
      availability: product.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: `/product/${product.slug}`,
    },
  };

  return (
    <div className="container">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav className="breadcrumbs" aria-label="مسار التنقل">
        <Link href="/">الرئيسية</Link>
        <span className="sep">/</span>
        <Link href="/shop">المتجر</Link>
        {product.category ? (
          <>
            <span className="sep">/</span>
            <Link href={`/category/${product.category.slug}`}>{product.category.name}</Link>
          </>
        ) : null}
        {product.brand ? (
          <>
            <span className="sep">/</span>
            <Link href={`/brands/${product.brand.slug}`}>{product.brand.name}</Link>
          </>
        ) : null}
        <span className="sep">/</span>
        <span className="clamp-1" style={{ maxWidth: 240 }}>{product.name}</span>
      </nav>

      <ProductDetail
        product={product}
        policy={size_exchange_policy || String(settings?.size_exchange_policy || '')}
        shippingFee={shippingFee}
        freeThreshold={freeThreshold}
        whatsappNumber={String((settings as any)?.support_whatsapp || '')}
      />

      {/* ------------------------------ Details ------------------------------ */}
      <div className="pdp-extra">
        <div className="detail-box">
          <h3>عن القطعة</h3>
          <p>
            {product.description ||
              `${product.name}${product.brand ? ' من ماركة ' + product.brand.name : ''} — قطعة مختارة بعناية من وكالاتنا الموثوقة.`}
          </p>
        </div>
        <div className="detail-box">
          <h3>تفاصيل سريعة</h3>
          <div className="info-list">
            {product.brand && (
              <div className="info-row">
                <span className="k">الماركة</span>
                <Link href={`/brands/${product.brand.slug}`} className="v" style={{ color: 'var(--accent)' }}>{product.brand.name}</Link>
              </div>
            )}
            {product.category && (
              <div className="info-row">
                <span className="k">التصنيف</span>
                <Link href={`/category/${product.category.slug}`} className="v" style={{ color: 'var(--accent)' }}>{product.category.name}</Link>
              </div>
            )}
            {product.store && (
              <div className="info-row">
                <span className="k">الوكالة</span>
                <span className="v">{product.store.name}{product.store.city ? ` — ${product.store.city}` : ''}</span>
              </div>
            )}
            {product.available_sizes?.length > 0 && (
              <div className="info-row">
                <span className="k">المقاسات</span>
                <span className="v">{product.available_sizes.join('، ')}</span>
              </div>
            )}
            <div className="info-row">
              <span className="k">الشحن</span>
              <span className="v">
                <IconTruck size={15} style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: 4 }} />
                موحّد {shippingFee} ل.س — مجاني فوق {freeThreshold} ل.س
              </span>
            </div>
            <div className="info-row">
              <span className="k">الطلبات المقسّمة</span>
              <span className="v">
                <IconLayers size={15} style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: 4 }} />
                نقطة فرز واحدة وطرد واحد
              </span>
            </div>
            <div className="info-row">
              <span className="k">الضمان</span>
              <span className="v">
                <IconShield size={15} style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: 4 }} />
                تأكيد التوفر قبل الشحن
              </span>
            </div>
          </div>
        </div>
      </div>

      {seller_trust && (seller_trust.on_time_shipping_rate !== null || seller_trust.response_hours !== null || seller_trust.return_rate !== null) && (
        <section className="detail-box mt-12">
          <h3>أداء الوكالة خلال 90 يوماً</h3>
          <div className="flex gap-8 flex-wrap">
            {seller_trust.badges.map((badge) => <span key={badge} className="badge badge-accent">{badge}</span>)}
          </div>
          <div className="info-list">
            {seller_trust.on_time_shipping_rate !== null && <div className="info-row"><span>الشحن في الموعد</span><strong>{seller_trust.on_time_shipping_rate}%</strong></div>}
            {seller_trust.response_hours !== null && <div className="info-row"><span>متوسط الاستجابة للطلب</span><strong>{seller_trust.response_hours} ساعة</strong></div>}
            {seller_trust.return_rate !== null && <div className="info-row"><span>معدل الإرجاع</span><strong>{seller_trust.return_rate}%</strong></div>}
          </div>
        </section>
      )}
      <MarketplaceReviews slug={product.slug} />

      {/* ------------------------------ Related ------------------------------ */}
      {related.length > 0 && (
        <section className="section">
          <div className="section-head">
            <div>
              <span className="eyebrow">قد يعجبك أيضاً</span>
              <h2 className="section-title">قطع مشابهة</h2>
            </div>
            <Link href={product.category ? `/category/${product.category.slug}` : '/shop'} className="link-more">
              عرض المزيد
            </Link>
          </div>
          <div className="product-grid">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
