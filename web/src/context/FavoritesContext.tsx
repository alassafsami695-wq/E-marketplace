'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface ToggleResult {
  ok: boolean;
  favorited?: boolean;
  authRequired?: boolean;
}

interface FavoritesContextValue {
  ids: number[];
  loading: boolean;
  isFavorite: (productId: number) => boolean;
  toggle: (productId: number) => Promise<ToggleResult>;
  remove: (productId: number) => Promise<void>;
  reload: () => Promise<void>;
}

const FavoritesContext = createContext<FavoritesContextValue>({
  ids: [],
  loading: false,
  isFavorite: () => false,
  toggle: async () => ({ ok: false }),
  remove: async () => undefined,
  reload: async () => undefined,
});

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [ids, setIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!user) {
      setIds([]);
      return;
    }
    setLoading(true);
    try {
      const res = await api<{ data: { ids: number[] } }>('/favorites');
      setIds(res.data.ids || []);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const isFavorite = useCallback((productId: number) => ids.includes(productId), [ids]);

  const toggle = useCallback(
    async (productId: number): Promise<ToggleResult> => {
      if (!user) return { ok: false, authRequired: true };
      try {
        const res = await api<{ data: { favorited: boolean; product_id: number } }>(`/favorites/${productId}`, { method: 'POST' });
        const favorited = res.data.favorited;
        setIds((prev) => (favorited ? Array.from(new Set([...prev, productId])) : prev.filter((id) => id !== productId)));
        return { ok: true, favorited };
      } catch {
        return { ok: false };
      }
    },
    [user]
  );

  const remove = useCallback(async (productId: number) => {
    try {
      await api(`/favorites/${productId}`, { method: 'DELETE' });
    } catch {
      /* ignore */
    }
    setIds((prev) => prev.filter((id) => id !== productId));
  }, []);

  const value = useMemo<FavoritesContextValue>(
    () => ({ ids, loading, isFavorite, toggle, remove, reload }),
    [ids, loading, isFavorite, toggle, remove, reload]
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  return useContext(FavoritesContext);
}
