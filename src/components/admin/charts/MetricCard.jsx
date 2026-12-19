import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import Sparkline from './Sparkline';

// Yalnız sparkline rengi için; kart her tonda sade beyazdır.
const TONES = {
  orange: { stroke: '#f97316', fill: '#f9731622' },
  blue: { stroke: '#0ea5e9', fill: '#0ea5e922' },
  emerald: { stroke: '#10b981', fill: '#10b98122' },
  purple: { stroke: '#8b5cf6', fill: '#8b5cf622' },
  amber: { stroke: '#f59e0b', fill: '#f59e0b22' },
  rose: { stroke: '#f43f5e', fill: '#f43f5e22' },
};

function formatNumber(n) {
  if (typeof n !== 'number') return n;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString('tr-TR');
}

/**
 * MetricCard - sade istatistik karti (admin)
 * props:
 *  icon, label, value, hint (opsiyonel alt yazi)
 *  delta: yuzde degisim sayisi (opsiyonel)
 *  spark: number[] (sparkline)
 *  tone: orange | blue | emerald | purple | amber | rose
 *  format: 'number' | 'raw' (default 'number')
 */
function MetricCard({
  icon: Icon,
  label,
  value,
  hint,
  delta,
  spark,
  tone = 'orange',
  format = 'number',
  className = '',
}) {
  const t = TONES[tone] || TONES.orange;
  const display = format === 'number' && typeof value === 'number' ? formatNumber(value) : value;

  let DeltaIcon = Minus;
  let deltaColor = 'text-warm-500 bg-warm-100';
  if (typeof delta === 'number') {
    if (delta > 0) {
      DeltaIcon = TrendingUp;
      deltaColor = 'text-emerald-700 bg-emerald-50';
    } else if (delta < 0) {
      DeltaIcon = TrendingDown;
      deltaColor = 'text-rose-700 bg-rose-50';
    }
  }

  return (
    <div className={`admin-card rounded-2xl border border-warm-200/70 bg-white px-4 py-3 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-warm-500">
            {Icon && <Icon size={13} className="shrink-0 text-warm-400" />}
            <span className="truncate">{label}</span>
          </div>
          <div className="mt-0.5 text-xl font-extrabold leading-tight tabular-nums text-charcoal-900">{display}</div>
          <div className="mt-1 flex items-center gap-1.5 text-[11px]">
            {typeof delta === 'number' && (
              <span className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold tabular-nums ${deltaColor}`}>
                <DeltaIcon size={11} />
                {delta > 0 ? '+' : ''}
                {delta}%
              </span>
            )}
            {hint && <span className="truncate text-warm-500">{hint}</span>}
          </div>
        </div>
        {spark && spark.length > 0 && (
          <div className="hidden w-20 shrink-0 sm:block">
            <Sparkline data={spark} stroke={t.stroke} fill={t.fill} height={32} width={80} showDot={false} strokeWidth={1.5} />
          </div>
        )}
      </div>
    </div>
  );
}

export default MetricCard;
