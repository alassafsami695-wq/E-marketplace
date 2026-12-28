import { formatNumber } from '@/lib/format';

export interface BarDatum {
  label: string;
  value: number;
  hint?: string;
}

/** مخطط أعمدة بسيط بدون مكتبات خارجية */
export default function BarChart({
  data,
  height = 190,
  unit = 'ل.س',
  emptyText = 'لا توجد بيانات في هذه الفترة',
}: {
  data: BarDatum[];
  height?: number;
  unit?: string;
  emptyText?: string;
}) {
  if (!data || data.length === 0) {
    return <div className="muted small" style={{ padding: '24px 0' }}>{emptyText}</div>;
  }

  const max = Math.max(...data.map((d) => d.value), 0);
  const total = data.reduce((sum, d) => sum + d.value, 0);

  return (
    <>
      <div className="bar-chart" style={{ height }} role="img" aria-label="مخطط الأعمدة">
        {data.map((d, i) => {
          const pct = max > 0 ? Math.max(2, Math.round((d.value / max) * 100)) : 2;
          const title = `${d.label}: ${formatNumber(d.value)} ${unit}${d.hint ? ` — ${d.hint}` : ''}`;
          return (
            <div key={`${d.label}-${i}`} className={`bar-col ${d.value <= 0 ? 'is-zero' : ''}`} title={title}>
              <span className="bar-value">{d.value > 0 ? formatNumber(Math.round(d.value)) : ''}</span>
              <div className="bar-fill-wrap">
                <div className="bar-fill" style={{ height: d.value > 0 ? `${pct}%` : '3px' }} />
              </div>
              <span className="bar-label">{d.label}</span>
            </div>
          );
        })}
      </div>
      {total === 0 ? <p className="hint mt-8">{emptyText}</p> : null}
    </>
  );
}
