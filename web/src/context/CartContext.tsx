'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useToast } from '@/context/ToastContext';

export interface CartItem {
  variantId: number;
  productId: number;
  slug: string;
  name: string;
  brand: string;
  image: string;
  size: string;
  color: string;
  price: number;
  qty: number;
  maxStock: number;
  storeName?: string;
}

export type NewCartItem = Omit<CartItem, 'qty'>;

interface CartContextValue {
  items: CartItem[];
  mounted: boolean;
  count: number;
  subtotal: number;
  add: (item: NewCartItem, qty?: number) => boolean;
  remove: (variantId: number) => void;
  setQty: (variantId: number, qty: number) => void;
  clear: () => void;
}

const STORAGE_KEY = 'fs_cart_v1';

const CartContext = createContext<CartContextValue>({
  items: [],
  mounted: false,
  count: 0,
  subtotal: 0,
  add: () => false,
  remove: () => undefined,
  setQty: () => undefined,
  clear: () => undefined,
});

export function CartProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const [items, setItems] = useState<CartItem[]>([]);
  const [mounted, setMounted] = useState(false);
  const firstPersist = useRef(true);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed.filter((i) => i && typeof i.variantId === 'number' && i.qty > 0));
      }
    } catch {
      /* ignore corrupted cart */
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* storage full / disabled */
    }
    firstPersist.current = false;
  }, [items, mounted]);

  const add = useCallback(
    (item: NewCartItem, qty = 1): boolean => {
      const maxStock = Math.max(1, item.maxStock || 1);
      const wanted = Math.min(Math.max(1, qty), maxStock);
      let limitReached = false;

      setItems((prev) => {
        const existing = prev.find((i) => i.variantId === item.variantId);
        if (existing) {
          const nextQty = existing.qty + wanted;
          if (nextQty > maxStock) {
            limitReached = true;
            return prev.map((i) => (i.variantId === item.variantId ? { ...i, ...item, maxStock, qty: maxStock } : i));
          }
          return prev.map((i) => (i.variantId === item.variantId ? { ...i, ...item, maxStock, qty: nextQty } : i));
        }
        return [...prev, { ...item, maxStock, qty: wanted }];
      });

      if (limitReached) {
        toast(`الكمية المتوفرة من «${item.name}» هي ${maxStock} فقط، وتم ضبط السلة على الحد الأقصى.`, 'info');
      } else {
        toast(`تمت إضافة «${item.name}» إلى السلة`);
      }
      return true;
    },
    [toast]
  );

  const remove = useCallback((variantId: number) => {
    setItems((prev) => prev.filter((i) => i.variantId !== variantId));
  }, []);

  const setQty = useCallback((variantId: number, qty: number) => {
    setItems((prev) =>
      prev.map((i) => (i.variantId === variantId ? { ...i, qty: Math.min(Math.max(1, qty), Math.max(1, i.maxStock)) } : i))
    );
  }, []);

  const clear = useCallback(() => {
    setItems([]);
  }, []);

  const count = useMemo(() => items.reduce((sum, i) => sum + i.qty, 0), [items]);
  const subtotal = useMemo(() => Math.round(items.reduce((sum, i) => sum + i.price * i.qty, 0) * 100) / 100, [items]);

  const value = useMemo<CartContextValue>(
    () => ({ items, mounted, count, subtotal, add, remove, setQty, clear }),
    [items, mounted, count, subtotal, add, remove, setQty, clear]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  return useContext(CartContext);
}

export const COUPON_STORAGE_KEY = 'fs_coupon_v1';
