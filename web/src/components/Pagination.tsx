import Link from 'next/link';
import type { Meta } from '@/lib/types';
import { IconChevronLeft, IconChevronRight } from '@/components/Icons';

type Params = Record<string, string | string[] | undefined>;

function buildHref(basePath: string, params: Params, page: number): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (key === 'page' || value === undefined) return;
    if (Array.isArray(value)) value.forEach((v) => sp.append(key, v));
    else if (value !== '') sp.set(key, value);
  });
  if (page > 1) sp.set('page', String(page));
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export default function Pagination({
  meta,
  basePath,
  params = {},
  anchor = '',
}: {
  meta?: Meta | null;
  basePath: string;
  params?: Params;
  anchor?: string;
}) {
  if (!meta || meta.last_page <= 1) return null;

  const current = meta.current_page;
  const last = meta.last_page;
  const pages: (number | 'dots')[] = [];
  const push = (p: number | 'dots') => {
    if (pages[pages.length - 1] !== p) pages.push(p);
  };

  const windowStart = Math.max(2, current - 1);
  const windowEnd = Math.min(last - 1, current + 1);
  push(1);
  if (windowStart > 2) push('dots');
  for (let p = windowStart; p <= windowEnd; p++) push(p);
  if (windowEnd < last - 1) push('dots');
  push(last);

  const href = (page: number) => `${buildHref(basePath, params, page)}${anchor}`;

  return (
    <nav className="pagination" aria-label="التنقل بين الصفحات">
      <Link href={href(current - 1)} className={`page-link ${current <= 1 ? 'is-disabled' : ''}`} aria-disabled={current <= 1}>
        <IconChevronRight size={16} />
        <span className="hide-mobile">السابق</span>
      </Link>
      {pages.map((p, i) =>
        p === 'dots' ? (
          <span key={`dots-${i}`} className="muted" style={{ padding: '0 4px' }}>…</span>
        ) : (
          <Link key={p} href={href(p)} className={`page-link ${p === current ? 'is-active' : ''}`} aria-current={p === current ? 'page' : undefined}>
            {p}
          </Link>
        )
      )}
      <Link href={href(current + 1)} className={`page-link ${current >= last ? 'is-disabled' : ''}`} aria-disabled={current >= last}>
        <span className="hide-mobile">التالي</span>
        <IconChevronLeft size={16} />
      </Link>
    </nav>
  );
}
