'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import Footer from '@/components/Footer';
import MobileBottomBar from '@/components/MobileBottomBar';

/** يخفي تذييل الموقع والشريط السفلي داخل لوحتي الوكالة والإدارة */
export default function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '/';
  const isDashboard = pathname.startsWith('/agency') || pathname.startsWith('/admin');

  if (isDashboard) {
    return <>{children}</>;
  }

  return (
    <>
      {children}
      <Footer />
      <MobileBottomBar />
    </>
  );
}
