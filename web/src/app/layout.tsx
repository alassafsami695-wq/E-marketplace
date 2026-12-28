import type { Metadata, Viewport } from 'next';
import './globals.css';
import Providers from '@/components/Providers';
import Header from '@/components/Header';
import SiteChrome from '@/components/SiteChrome';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'خَيْط — سوق الأزياء والملابس متعدد البائعين',
    template: '%s | خَيْط',
  },
  description:
    'خَيْط سوق إلكتروني متعدد البائعين يجمع أبرز المتاجر والمصممين لتقديم ملابس عالية الجودة بتجربة تسوق موحدة. تسوّق من عشرات البوتيكات المستقلة في مكان واحد.',
  keywords: ['خيط', 'سوق أزياء', 'ملابس', 'متعدد البائعين', 'بوتيكات', 'فساتين', 'رجالي', 'نسائي', 'أطفال', 'Khayt'],
  applicationName: 'خَيْط',
  authors: [{ name: 'خَيْط' }],
  openGraph: {
    type: 'website',
    locale: 'ar_SA',
    siteName: 'خَيْط | سوق الأزياء',
    title: 'خَيْط — سوق الأزياء والملابس متعدد البائعين',
    description:
      'سوق إلكتروني متعدد البائعين يجمع أبرز المتاجر والمصممين لتقديم ملابس عالية الجودة بتجربة تسوق موحدة.',
    url: siteUrl,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'خَيْط | سوق الأزياء',
    description: 'سوق الأزياء والملابس متعدد البائعين — تسوّق من عشرات البوتيكات في مكان واحد.',
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#FAF9F6',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>
        <Providers>
          <Header />
          <main>
            <SiteChrome>{children}</SiteChrome>
          </main>
        </Providers>
      </body>
    </html>
  );
}
