const SERVER_API = (
  process.env.API_URL_INTERNAL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://127.0.0.1:8000/api'
).replace(/\/$/, '');

/**
 * جلب بيانات من الـ API في مكوّنات السيرفر (SSR / ISR / SEO).
 * يعيد null عند فشل الاتصال حتى لا تنهار الصفحة.
 */
export async function serverGet<T = any>(path: string, revalidate: number | false = 120): Promise<T | null> {
  try {
    const res = await fetch(`${SERVER_API}${path}`, {
      headers: { Accept: 'application/json' },
      ...(revalidate === false ? { cache: 'no-store' as const } : { next: { revalidate } }),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/**
 * نسخة تُرجع الحالة أيضاً للتفريق بين «غير موجود 404» و«الخادم متوقف».
 */
export async function serverGetSafe<T = any>(
  path: string,
  revalidate: number | false = 120
): Promise<{ ok: boolean; status: number; json: T | null }> {
  try {
    const res = await fetch(`${SERVER_API}${path}`, {
      headers: { Accept: 'application/json' },
      ...(revalidate === false ? { cache: 'no-store' as const } : { next: { revalidate } }),
    });
    let json: T | null = null;
    try {
      json = (await res.json()) as T;
    } catch {
      /* no json */
    }
    return { ok: res.ok, status: res.status, json };
  } catch {
    return { ok: false, status: 0, json: null };
  }
}

export function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && `${v}` !== '') sp.set(k, String(v));
  });
  const s = sp.toString();
  return s ? `?${s}` : '';
}
