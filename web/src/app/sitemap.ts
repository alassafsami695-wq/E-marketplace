import type { MetadataRoute } from 'next';
import { serverGetSafe } from '@/lib/server';

interface SitemapEntry {
  slug: string;
  updated_at?: string | null;
}

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/shop`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/brands`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/categories`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/cart`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${base}/login`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${base}/register`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
  ];

  const [productsRes, brandsRes, categoriesRes] = await Promise.all([
    serverGetSafe<{ data: SitemapEntry[] }>('/products?per_page=100&sort=newest'),
    serverGetSafe<{ data: SitemapEntry[] }>('/brands'),
    serverGetSafe<{ data: SitemapEntry[] }>('/categories'),
  ]);

  const productRoutes: MetadataRoute.Sitemap = productsRes.ok
    ? (productsRes.json?.data || [])
        .filter((p) => Boolean(p.slug))
        .map((p) => ({
          url: `${base}/product/${p.slug}`,
          lastModified: p.updated_at ? new Date(p.updated_at) : now,
          changeFrequency: 'daily' as const,
          priority: 0.7,
        }))
    : [];

  const brandRoutes: MetadataRoute.Sitemap = brandsRes.ok
    ? (brandsRes.json?.data || [])
        .filter((b) => Boolean(b.slug))
        .map((b) => ({
          url: `${base}/brands/${b.slug}`,
          lastModified: now,
          changeFrequency: 'weekly' as const,
          priority: 0.6,
        }))
    : [];

  const categoryRoutes: MetadataRoute.Sitemap = categoriesRes.ok
    ? (categoriesRes.json?.data || [])
        .filter((c) => Boolean(c.slug))
        .map((c) => ({
          url: `${base}/category/${c.slug}`,
          lastModified: now,
          changeFrequency: 'weekly' as const,
          priority: 0.6,
        }))
    : [];

  return [...staticRoutes, ...productRoutes, ...brandRoutes, ...categoryRoutes];
}
