'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { roleHome, useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useFavorites } from '@/context/FavoritesContext';
import { useToast } from '@/context/ToastContext';
import NotificationBell from '@/components/NotificationBell';

const NAV = [
  { href: '/', label: 'الرئيسية' },
  { href: '/shop', label: 'المتجر' },
  { href: '/shop?sort=newest', label: 'وصل حديثاً' },
  { href: '/categories', label: 'التصنيفات' },
  { href: '/brands', label: 'البائعين والماركات' },
];

function MSIcon({ name, className = '', style }: { name: string; className?: string; style?: React.CSSProperties }) {
  return <span className={`material-symbols-outlined ${className}`.trim()} style={style} aria-hidden="true">{name}</span>;
}

export default function Header() {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const { count, mounted } = useCart();
  const { ids } = useFavorites();
  const { toast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [q, setQ] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setMenuOpen(false); }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [menuOpen]);

  const isActive = (href: string) => {
    const base = href.split('?')[0];
    if (base === '/') return pathname === '/';
    if (base === '/shop') return pathname.startsWith('/shop') || pathname.startsWith('/product');
    if (base === '/brands') return pathname.startsWith('/brands');
    if (base === '/categories') return pathname.startsWith('/categories') || pathname.startsWith('/category');
    return pathname.startsWith(base);
  };

  const handleLogout = async () => {
    await logout();
    setMenuOpen(false);
    toast('تم تسجيل الخروج بنجاح');
    router.push('/');
  };

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    router.push(term ? `/shop?q=${encodeURIComponent(term)}` : '/shop');
  };

  const home = roleHome(user?.role);
  const favCount = mounted ? ids.length : 0;
  const cartCount = mounted ? count : 0;

  return (
    <>
      <div className="announce">
        <div className="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MSIcon name="local_shipping" style={{ fontSize: 18, color: '#FFAD4C' }} />
            <span style={{ fontSize: 12, fontWeight: 500 }}>شحن مجاني للطلبات فوق 250 د.إ من كافة المتاجر</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 500 }}>خصم إضافي 15% على الطلب الأول:</span>
            <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, monospace', fontSize: 12, padding: '2px 8px', borderRadius: 4, background: '#F4F3F0', color: '#1A1C1A' }}>KHAYT15</span>
          </div>
        </div>
      </div>

      <header className="site-header" style={{ background: '#FFFFFF', borderBottom: '1px solid #DEBFC0' }}>
        <div className="container" style={{ paddingTop: 14, paddingBottom: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
            <Link href="/" className="logo" aria-label="خَيْط — الصفحة الرئيسية" style={{ textDecoration: 'none' }}>
              <span style={{ width: 42, height: 42, borderRadius: 8, background: '#7E0F26', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <MSIcon name="checkroom" style={{ fontSize: 24 }} />
              </span>
              <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
                <span style={{ fontFamily: "'Readex Pro','IBM Plex Sans Arabic',sans-serif", fontSize: 22, fontWeight: 700, color: '#1A1C1A' }}>خَيْط</span>
                <span style={{ fontSize: 12, color: '#574142', marginTop: 4 }}>سوق الأزياء</span>
              </span>
            </Link>

            <form onSubmit={onSearch} role="search" className="kh-header-search" style={{ flex: '1 1 320px', maxWidth: 560, display: 'flex', alignItems: 'center', background: '#F4F3F0', border: '1px solid #DEBFC0', borderRadius: 8, padding: '4px 14px' }}>
              <input
                type="search"
                aria-label="ابحث في السوق"
                placeholder="ابحث عن فساتين، قمصان، أو ماركات مستقلة..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                style={{ flex: 1, border: 0, background: 'transparent', padding: '10px 0', fontSize: 14, color: '#1A1C1A', outline: 'none', minWidth: 0 }}
              />
              <button type="submit" aria-label="بحث" style={{ width: 36, height: 36, border: 0, background: 'transparent', color: '#7E0F26', borderRadius: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                <MSIcon name="search" style={{ fontSize: 22 }} />
              </button>
            </form>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
              <Link href={user?.role === 'agency' ? '/agency' : '/register'} className="kh-sell-btn" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderRadius: 8, border: '1px solid #DEBFC0', background: '#fff', color: '#7E0F26', fontSize: 14, fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap' }}>
                <MSIcon name="storefront" style={{ fontSize: 20 }} />
                <span className="kh-hide-sm">بع معنا</span>
              </Link>

              <Link href={user ? '/account/favorites' : '/login?next=/account/favorites'} aria-label="المفضلة" style={{ width: 42, height: 42, borderRadius: 999, border: '1px solid #DEBFC0', background: '#fff', color: '#1A1C1A', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', position: 'relative' }}>
                <MSIcon name="favorite" style={{ fontSize: 22 }} />
                {favCount > 0 && <span style={{ position: 'absolute', top: -4, insetInlineEnd: -4, minWidth: 18, height: 18, padding: '0 4px', borderRadius: 999, background: '#7E0F26', color: '#fff', fontSize: 10, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{favCount}</span>}
              </Link>

              <Link href="/cart" aria-label="سلة التسوق" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderRadius: 8, background: '#7E0F26', color: '#fff', textDecoration: 'none', fontSize: 14, fontWeight: 600, position: 'relative' }}>
                <MSIcon name="shopping_bag" style={{ fontSize: 20 }} />
                <span className="kh-hide-sm">السلة</span>
                <span style={{ minWidth: 20, height: 20, padding: '0 5px', borderRadius: 999, background: '#fff', color: '#7E0F26', fontSize: 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{cartCount > 99 ? '99+' : cartCount}</span>
              </Link>

              <div className="kh-bell-wrap"><NotificationBell /></div>

              {loading ? null : user ? (
                <div className="user-area" ref={menuRef} style={{ position: 'relative' }}>
                  <button type="button" onClick={() => setMenuOpen((v) => !v)} aria-haspopup="menu" aria-expanded={menuOpen} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderRadius: 8, border: '1px solid #DEBFC0', background: '#fff', color: '#1A1C1A', fontSize: 13, fontWeight: 600, cursor: 'pointer', maxWidth: 160 }}>
                    <MSIcon name="person" style={{ fontSize: 20 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name}</span>
                  </button>
                  {menuOpen && (
                    <div className="dropdown" role="menu">
                      <div className="dropdown-head">
                        <div className="dropdown-name">{user.name}</div>
                        <div className="dropdown-email">{user.email}</div>
                      </div>
                      {user.role === 'customer' && (
                        <>
                          <Link href="/account" className="dropdown-item">حسابي</Link>
                          <Link href="/account/orders" className="dropdown-item">طلباتي</Link>
                          <Link href="/account/favorites" className="dropdown-item">المفضلة</Link>
                        </>
                      )}
                      {user.role === 'agency' && (
                        <>
                          <Link href="/agency" className="dropdown-item">لوحة الوكالة</Link>
                          <Link href="/agency/orders" className="dropdown-item">طلبات الوكالة</Link>
                          <Link href="/agency/products" className="dropdown-item">المنتجات</Link>
                        </>
                      )}
                      {user.role === 'admin' && (
                        <>
                          <Link href="/admin" className="dropdown-item">لوحة الإدارة</Link>
                          <Link href="/admin/orders" className="dropdown-item">إدارة الطلبات</Link>
                        </>
                      )}
                      <hr className="divider" style={{ margin: '6px 0' }} />
                      <button type="button" className="dropdown-item danger" onClick={() => void handleLogout()}>تسجيل الخروج</button>
                    </div>
                  )}
                </div>
              ) : (
                <Link href="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderRadius: 8, border: '1px solid #DEBFC0', background: '#fff', color: '#1A1C1A', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>
                  <MSIcon name="person" style={{ fontSize: 20 }} />
                  <span className="kh-hide-sm">دخول</span>
                </Link>
              )}
            </div>
          </div>

          <nav aria-label="التنقل الرئيسي" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, overflowX: 'auto', paddingBottom: 2 }}>
            <ul style={{ display: 'flex', alignItems: 'center', gap: 28, listStyle: 'none', margin: 0, padding: 0, flexShrink: 0 }}>
              {NAV.map((item) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link href={item.href} style={{ fontSize: 14, fontWeight: 600, color: active ? '#7E0F26' : '#574142', textDecoration: 'none', paddingBottom: 6, borderBottom: active ? '2px solid #7E0F26' : '2px solid transparent', display: 'inline-block', whiteSpace: 'nowrap' }}>
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <span className="kh-hide-mobile" style={{ fontSize: 12, color: '#8B7171', whiteSpace: 'nowrap' }}>أكثر من 120 متجراً مستقلاً في منصة واحدة</span>
          </nav>
        </div>
      </header>
    </>
  );
}
