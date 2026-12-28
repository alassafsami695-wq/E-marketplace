export const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api').replace(/\/$/, '');
export const TOKEN_KEY = 'fs_token';

export class ApiError extends Error {
  status: number;
  errors: Record<string, string[]>;
  constructor(message: string, status = 0, errors: Record<string, string[]> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

interface ApiOptions {
  method?: string;
  body?: unknown;
  token?: string | null;
  auth?: boolean;
  formData?: FormData;
}

/** استدعاء موحّد لواجهة الـ API مع معالجة الأخطاء والرسائل العربية */
export async function api<T = any>(path: string, options: ApiOptions = {}): Promise<T> {
  const { method = 'GET', body, formData } = options;
  const token = options.auth === false ? null : options.token !== undefined ? options.token : getToken();

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload: BodyInit | undefined;
  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { method, headers, body: payload, cache: 'no-store' });
  } catch {
    throw new ApiError('تعذّر الاتصال بالخادم. تأكد من تشغيل واجهة الـ API ثم حاول مجدداً.', 0);
  }

  let json: any = null;
  try {
    json = await res.json();
  } catch {
    /* response without JSON */
  }

  if (!res.ok) {
    const errors: Record<string, string[]> = json?.errors || {};
    const firstFieldError = Object.values(errors).flat()[0];
    const message =
      firstFieldError ||
      (typeof json?.message === 'string' && json.message) ||
      (res.status === 401
        ? 'انتهت صلاحية الجلسة. يرجى تسجيل الدخول مجدداً.'
        : res.status === 403
          ? 'غير مصرح لك بهذا الإجراء.'
          : res.status === 404
            ? 'العنصر المطلوب غير موجود.'
            : 'حدث خطأ غير متوقع، حاول مرة أخرى.');
    throw new ApiError(message, res.status, errors);
  }

  return json as T;
}
