export interface StoredCoupon {
  code: string;
  discount: number;
}

const KEY = 'fs_coupon_v1';

export function getStoredCoupon(): StoredCoupon | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.code === 'string' && parsed.code.length > 0) {
      return { code: parsed.code, discount: Number(parsed.discount) || 0 };
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function setStoredCoupon(coupon: StoredCoupon | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (coupon) localStorage.setItem(KEY, JSON.stringify(coupon));
    else localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export interface CouponPreviewResponse {
  data: {
    valid: boolean;
    discount: number;
    message: string;
    coupon?: { code: string; type: string; value: number; description?: string | null };
  };
}

export function defaultShippingSettings(): { shipping_fee: number; free_shipping_threshold: number } {
  return { shipping_fee: 25, free_shipping_threshold: 500 };
}
