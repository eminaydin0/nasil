import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import Sparkline from '../charts/Sparkline';
import { AdminBadge } from '../adminUi';

/** Analitik bölümlerinin ortak küçük parçaları (adminUi ile aynı ölçüler). Biçimlendiriciler: ./format.js */

/** Yüzde değişim etiketi: +12% yeşil, -5% kırmızı, 0 gri. */
export function DeltaBadge({ value, title = 'Önceki döneme göre' }) {
  if (typeof value !== 'number') return null;
  const tone = value > 0 ? 'green' : value < 0 ? 'red' : 'gray';
  const Icon = value > 0 ? ArrowUpRight : value < 0 ? ArrowDownRight : Minus;
  return (
    <span title={title}>
      <AdminBadge tone={tone} className="tabular-nums">
        <Icon size={11} strokeWidth={2.5} />
        {value > 0 ? '+' : ''}
        {value}%
      </AdminBadge>
    </span>
  );
}

/**
 * Tek şerit halinde rakamlar; hücreler ince çizgiyle ayrılır.
 * items: [{ label, value, icon, sub, delta, spark, tone: 'default'|'red'|'green'|'orange', title }]
 * cols: grid sınıfları (tam string, ör. 'grid-cols-2 lg:grid-cols-4')
 */
export function StatStrip({ items, cols = 'grid-cols-2 lg:grid-cols-4', className = '' }) {
  return (
    <div
      className={`admin-card grid gap-px overflow-hidden rounded-2xl border border-warm-200/70 bg-warm-200/70 ${cols} ${className}`}
    >
      {items.map((it) => {
        const valueColor =
          it.tone === 'red'
            ? 'text-rose-600'
            : it.tone === 'green'
              ? 'text-emerald-700'
              : it.tone === 'orange'
                ? 'text-orange-600'
                : 'text-charcoal-900';
        return (
          <div key={it.label} className="flex min-w-0 items-start gap-3 bg-white px-4 py-3" title={it.title}>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-warm-500">
                {it.icon && <it.icon size={13} className="shrink-0 text-warm-400" />}
                <span className="truncate">{it.label}</span>
              </div>
              <div className={`mt-0.5 truncate text-xl font-extrabold leading-tight tabular-nums ${valueColor}`}>
                {it.value}
              </div>
              {(it.sub != null || typeof it.delta === 'number') && (
                <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] text-warm-500">
                  <DeltaBadge value={it.delta} />
                  {it.sub != null && <span className="truncate">{it.sub}</span>}
                </div>
              )}
            </div>
            {it.spark && it.spark.length > 1 && (
              <div className="hidden w-20 shrink-0 self-center sm:block">
                <Sparkline data={it.spark} stroke="#f97316" fill="#f9731622" height={32} width={80} showDot={false} strokeWidth={1.5} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Başlıklı beyaz kutu (Özet sayfasındaki panellerle aynı). */
export function Panel({ title, icon: Icon, description, action, children, className = '', bodyClassName = 'p-4' }) {
  return (
    <section className={`admin-card min-w-0 rounded-2xl border border-warm-200/70 bg-white ${className}`}>
      <div className="flex min-h-12 items-center justify-between gap-3 border-b border-warm-200/70 px-4 py-2">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-[13px] font-bold text-charcoal-900">
            {Icon && <Icon size={15} className="shrink-0 text-orange-600" />}
            <span className="truncate">{title}</span>
          </h3>
          {description && <p className="truncate text-[11px] text-warm-500">{description}</p>}
        </div>
        {action}
      </div>
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

/** Panel başlığındaki "Tümü →" bağlantısı. */
export function PanelLink({ onClick, children }) {
  if (!onClick) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="shrink-0 text-xs font-semibold text-orange-600 hover:text-orange-700"
    >
      {children} →
    </button>
  );
}

/** Tablo içi pay çubuğu + yüzde. */
export function ShareBar({ value, max, share, color = '#f97316', className = '', barWidth = 'w-24 shrink-0' }) {
  const width = max ? Math.max((value / max) * 100, value > 0 ? 2 : 0) : 0;
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className={`h-1.5 overflow-hidden rounded-full bg-warm-100 ${barWidth}`}>
        <div className="h-full rounded-full" style={{ width: `${width}%`, background: color }} />
      </div>
      {share != null && <span className="w-11 shrink-0 text-right text-xs tabular-nums text-warm-500">%{share}</span>}
    </div>
  );
}

/** Tablo boşken gösterilen satır. */
export function EmptyRow({ colSpan, children }) {
  return (
    <tr>
      <td colSpan={colSpan} className="!py-10 text-center text-[13px] !text-warm-500">
        {children}
      </td>
    </tr>
  );
}

/** Kısa açıklama / not satırı. */
export function Note({ icon: Icon, children }) {
  return (
    <p className="flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-warm-500">
      {Icon && <Icon size={13} className="mt-px shrink-0 text-warm-400" />}
      <span>{children}</span>
    </p>
  );
}


/** Tablo üstündeki küçük başlık satırı. */
export function SectionTitle({ title, description, children }) {
  return (
    <div className="mb-2 flex flex-wrap items-end justify-between gap-2 px-1">
      <div className="min-w-0">
        <h3 className="text-[13px] font-bold text-charcoal-900">{title}</h3>
        {description && <p className="text-[11px] text-warm-500">{description}</p>}
      </div>
      {children}
    </div>
  );
}
