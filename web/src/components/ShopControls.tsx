'use client';

import { useState, type FormEvent } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { Brand, Category } from '@/lib/types';
import { IconFilter, IconSearch, IconX } from '@/components/Icons';

const SORT_OPTIONS = [
  { value: 'newest', label: 'الأحدث أولاً' },
  { value: 'popular', label: 'الأكثر رواجاً' },
  { value: 'price_asc', label: 'السعر: من الأقل إلى الأعلى' },
  { value: 'price_desc', label: 'السعر: من الأعلى إلى الأقل' },
];

function useParamTools() {
  const router = useRouter();
  const pathname = usePathname() || '/shop';
  const searchParams = useSearchParams();

  const push = (sp: URLSearchParams) => {
    const qs = sp.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const update = (mutate: (sp: URLSearchParams) => void) => {
    const sp = new URLSearchParams(searchParams.toString());
    mutate(sp);
    sp.delete('page');
    push(sp);
  };

  const listOf = (key: string): string[] =>
    (searchParams.get(key) || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const toggleInList = (key: string, value: string) => {
    update((sp) => {
      const current = (sp.get(key) || '').split(',').filter(Boolean);
      const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
      if (next.length) sp.set(key, next.join(','));
      else sp.delete(key);
    });
  };

  const setOrDelete = (key: string, value: string) => {
    update((sp) => {
      if (value) sp.set(key, value);
      else sp.delete(key);
    });
  };

  const clearAll = () => {
    const sp = new URLSearchParams();
    // نحافظ على ترتيب العرض إن وُجد
    const sort = searchParams.get('sort');
    if (sort && sort !== 'newest') sp.set('sort', sort);
    push(sp);
  };

  return { router, pathname, searchParams, push, update, listOf, toggleInList, setOrDelete, clearAll };
}

/* ------------------------------ Sort select ------------------------------ */
export function SortSelect() {
  const { searchParams, setOrDelete } = useParamTools();
  const current = searchParams.get('sort') || 'newest';

  return (
    <label className="flex" style={{ gap: 8 }}>
      <span className="small muted nowrap">ترتيب حسب</span>
      <select
        className="select input-sm"
        style={{ width: 'auto', minWidth: 175 }}
        value={current}
        onChange={(e) => setOrDelete('sort', e.target.value === 'newest' ? '' : e.target.value)}
        aria-label="ترتيب المنتجات"
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}

/* ------------------------------ Active filters chips ------------------------------ */
export function ActiveFilters({
  brands,
  categories,
  lockedKeys = [],
}: {
  brands: Brand[];
  categories: Category[];
  lockedKeys?: string[];
}) {
  const { searchParams, update, toggleInList, setOrDelete, clearAll } = useParamTools();

  const chips: { key: string; value: string; label: string }[] = [];
  const locked = new Set(lockedKeys);

  if (!locked.has('brand')) {
    (searchParams.get('brand') || '').split(',').filter(Boolean).forEach((slug) => {
      const b = brands.find((x) => x.slug === slug || String(x.id) === slug);
      chips.push({ key: 'brand', value: slug, label: `الماركة: ${b?.name || slug}` });
    });
  }
  if (!locked.has('category')) {
    (searchParams.get('category') || '').split(',').filter(Boolean).forEach((slug) => {
      const c = categories.find((x) => x.slug === slug || String(x.id) === slug);
      chips.push({ key: 'category', value: slug, label: `التصنيف: ${c?.name || slug}` });
    });
  }
  if (!locked.has('size')) {
    (searchParams.get('size') || '').split(',').filter(Boolean).forEach((v) => {
      chips.push({ key: 'size', value: v, label: `المقاس: ${v}` });
    });
  }
  if (!locked.has('color')) {
    (searchParams.get('color') || '').split(',').filter(Boolean).forEach((v) => {
      chips.push({ key: 'color', value: v, label: `اللون: ${v}` });
    });
  }
  const min = searchParams.get('min_price');
  const max = searchParams.get('max_price');
  if (min || max) {
    chips.push({
      key: 'price',
      value: '',
      label: `السعر: ${min || '0'}${max ? ` — ${max}` : ' فأكثر'} ل.س`,
    });
  }
  const q = searchParams.get('q');
  if (q) chips.push({ key: 'q', value: q, label: `البحث: ${q}` });
  if (searchParams.get('featured')) chips.push({ key: 'featured', value: '', label: 'قطع مختارة' });
  if (searchParams.get('in_stock')) chips.push({ key: 'in_stock', value: '', label: 'المتوفر فقط' });

  if (chips.length === 0) return null;

  const removeChip = (chip: { key: string; value: string }) => {
    if (chip.key === 'price') {
      update((sp) => { sp.delete('min_price'); sp.delete('max_price'); });
    } else if (['brand', 'category', 'size', 'color'].includes(chip.key)) {
      toggleInList(chip.key, chip.value);
    } else {
      setOrDelete(chip.key, '');
    }
  };

  return (
    <div className="active-filters">
      {chips.map((chip, i) => (
        <button key={`${chip.key}-${chip.value}-${i}`} type="button" className="active-filter" onClick={() => removeChip(chip)}>
          {chip.label}
          <IconX size={13} />
        </button>
      ))}
      <button type="button" className="link-btn small" onClick={clearAll}>
        مسح الكل
      </button>
    </div>
  );
}

/* ------------------------------ Filters panel ------------------------------ */
export function FilterPanel({
  brands,
  categories,
  sizes,
  colors,
  hideBrands = false,
  hideCategories = false,
}: {
  brands: Brand[];
  categories: Category[];
  sizes: string[];
  colors: { name: string; hex?: string | null }[];
  hideBrands?: boolean;
  hideCategories?: boolean;
}) {
  const { searchParams, update, listOf, toggleInList, setOrDelete, clearAll } = useParamTools();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [minPrice, setMinPrice] = useState(searchParams.get('min_price') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('max_price') || '');

  const selectedBrands = listOf('brand');
  const selectedCategories = listOf('category');
  const selectedSizes = listOf('size');
  const selectedColors = listOf('color');
  const featured = Boolean(searchParams.get('featured'));
  const inStock = Boolean(searchParams.get('in_stock'));
  const activeCount =
    selectedBrands.length + selectedCategories.length + selectedSizes.length + selectedColors.length +
    (searchParams.get('min_price') ? 1 : 0) + (searchParams.get('max_price') ? 1 : 0) +
    (searchParams.get('q') ? 1 : 0) + (featured ? 1 : 0) + (inStock ? 1 : 0);

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    setOrDelete('q', q.trim());
  };

  const applyPrice = (e: FormEvent) => {
    e.preventDefault();
    update((sp) => {
      if (minPrice.trim() !== '') sp.set('min_price', minPrice.trim());
      else sp.delete('min_price');
      if (maxPrice.trim() !== '') sp.set('max_price', maxPrice.trim());
      else sp.delete('max_price');
    });
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-outline filters-toggle"
        style={{ width: '100%', marginBottom: 10 }}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <IconFilter size={17} />
        الفلاتر الذكية {activeCount > 0 ? `(${activeCount})` : ''}
      </button>

      <div className={`filters ${open ? 'is-open' : ''}`}>
        <div className="filters-head">
          <strong>الفلاتر</strong>
          {activeCount > 0 && (
            <button type="button" className="link-btn small" onClick={() => { setQ(''); setMinPrice(''); setMaxPrice(''); clearAll(); }}>
              مسح الكل
            </button>
          )}
        </div>

        <div className="filter-group">
          <form onSubmit={submitSearch} className="input-group">
            <input
              type="search"
              className="input input-sm"
              placeholder="ابحثي عن قطعة أو ماركة..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="البحث"
            />
            <button type="submit" className="btn btn-dark btn-sm" aria-label="بحث">
              <IconSearch size={16} />
            </button>
          </form>
        </div>

        {!hideBrands && brands.length > 0 && (
          <div className="filter-group">
            <div className="filter-title">الماركة</div>
            <div className="filter-options">
              {brands.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={`filter-chip ${selectedBrands.includes(b.slug) ? 'is-active' : ''}`}
                  onClick={() => toggleInList('brand', b.slug)}
                  aria-pressed={selectedBrands.includes(b.slug)}
                >
                  {b.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {!hideCategories && categories.length > 0 && (
          <div className="filter-group">
            <div className="filter-title">التصنيف</div>
            <div className="filter-options">
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`filter-chip ${selectedCategories.includes(c.slug) ? 'is-active' : ''}`}
                  onClick={() => toggleInList('category', c.slug)}
                  aria-pressed={selectedCategories.includes(c.slug)}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {sizes.length > 0 && (
          <div className="filter-group">
            <div className="filter-title">المقاس</div>
            <div className="filter-options">
              {sizes.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`filter-chip ${selectedSizes.includes(s) ? 'is-active' : ''}`}
                  onClick={() => toggleInList('size', s)}
                  aria-pressed={selectedSizes.includes(s)}
                  style={{ minWidth: 42 }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {colors.length > 0 && (
          <div className="filter-group">
            <div className="filter-title">اللون</div>
            <div className="filter-options">
              {colors.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  className={`filter-color ${selectedColors.includes(c.name) ? 'is-active' : ''}`}
                  onClick={() => toggleInList('color', c.name)}
                  aria-pressed={selectedColors.includes(c.name)}
                >
                  <i style={{ background: c.hex || '#c9bfb2' }} />
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="filter-group">
          <div className="filter-title">السعر (ل.س)</div>
          <form onSubmit={applyPrice}>
            <div className="range-inputs">
              <input
                type="number"
                min={0}
                className="input input-sm"
                placeholder="من"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                aria-label="أقل سعر"
              />
              <input
                type="number"
                min={0}
                className="input input-sm"
                placeholder="إلى"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                aria-label="أعلى سعر"
              />
            </div>
            <button type="submit" className="btn btn-outline btn-sm btn-block mt-8">تطبيق السعر</button>
          </form>
        </div>

        <div className="filter-group">
          <div className="filter-title">خيارات إضافية</div>
          <div className="flex-col gap-8">
            <label className="checkbox">
              <input type="checkbox" checked={inStock} onChange={(e) => setOrDelete('in_stock', e.target.checked ? '1' : '')} />
              المتوفر فقط
            </label>
            <label className="checkbox">
              <input type="checkbox" checked={featured} onChange={(e) => setOrDelete('featured', e.target.checked ? '1' : '')} />
              قطع مختارة
            </label>
          </div>
        </div>
      </div>
    </>
  );
}
