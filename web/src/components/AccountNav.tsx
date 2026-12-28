'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/account', label: 'نظرة عامة' },
  { href: '/account/orders', label: 'طلباتي' },
  { href: '/account/favorites', label: 'المفضلة' },
  { href: '/account/addresses', label: 'العناوين' },
  { href: '/account/wallet', label: 'المحفظة' },
  { href: '/account/returns', label: 'الاستبدال والإرجاع' },
  { href: '/account/notifications', label: 'الإشعارات' },
  { href: '/account/profile', label: 'بيانات الحساب' },
];

export default function AccountNav() {
  const pathname = usePathname() || '/account';

  const isActive = (href: string) => {
    if (href === '/account') return pathname === '/account';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="card" style={{ overflow: 'hidden' }}>
      <nav className="tabs" aria-label="أقسام الحساب" style={{ paddingTop: 6 }}>
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={`tab ${isActive(l.href) ? 'is-active' : ''}`}>
            {l.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
