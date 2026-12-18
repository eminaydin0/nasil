import { ChevronLeft, ChevronRight, Filter, Search, X, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';

/**
 * Ortak admin parçaları. Tüm yönetim sayfaları aynı ölçüleri kullanır:
 * kontrol yüksekliği h-9, kart iç boşluğu p-4, tablo satırı ~40px.
 * Sayfalama mantığı için ./usePagination.js
 */

export function AdminCard({ children, className = '', padding = true }) {
  return (
    <div className={`admin-card overflow-hidden rounded-2xl border border-warm-200/70 bg-white ${padding ? 'p-4' : ''} ${className}`}>
      {children}
    </div>
  );
}

/** Tablo kutusu. `footer` genelde <AdminPagination />. */
export function AdminTableWrap({ children, footer, className = '' }) {
  return (
    <div className={`admin-table-wrap overflow-hidden rounded-2xl border border-warm-200/70 bg-white ${className}`}>
      <div className="overflow-x-auto">{children}</div>
      {footer}
    </div>
  );
}

export function AdminEmpty({ icon: Icon, title, description, action }) {
  return (
    <AdminCard className="py-10 text-center">
      {Icon && (
        <div className="mx-auto mb-2.5 grid h-10 w-10 place-items-center rounded-xl bg-warm-100 text-warm-400">
          <Icon size={20} />
        </div>
      )}
      {title && <h3 className="text-sm font-bold text-charcoal-900">{title}</h3>}
      {description && <p className="mx-auto mt-1 max-w-sm text-xs text-warm-500">{description}</p>}
      {action && <div className="mt-3 flex justify-center">{action}</div>}
    </AdminCard>
  );
}

const CONTROL = 'h-9 rounded-lg border bg-white text-[13px] text-charcoal-900 transition-colors focus:outline-none';

export function AdminSearchInput({ value, onChange, placeholder = 'Ara…', className = '', autoFocus }) {
  return (
    <>
      <input
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className={`admin-search ${CONTROL} w-full border-warm-200 pl-9 pr-8 placeholder-warm-400 hover:border-warm-300 ${className}`}
      />
      {value ? (
        <button
          type="button"
          aria-label="Aramayı temizle"
          onClick={() => onChange?.({ target: { value: '' } })}
          className="absolute right-2 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded-md text-warm-400 hover:bg-warm-100 hover:text-charcoal-900"
        >
          <X size={13} />
        </button>
      ) : null}
    </>
  );
}

/** Değer seçiliyken (boş/"all" değilse) turuncu görünür; filtrenin açık olduğu bir bakışta anlaşılır. */
export function AdminFilterSelect({ value, onChange, children, className = '', 'aria-label': ariaLabel = 'Filtre' }) {
  const on = value !== '' && value !== 'all' && value != null;
  return (
    <div className={`relative min-w-[9rem] flex-1 sm:flex-none ${className}`}>
      <Filter size={13} className={`pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 ${on ? 'text-orange-500' : 'text-warm-400'}`} />
      <select
        value={value}
        onChange={onChange}
        aria-label={ariaLabel}
        className={`${CONTROL} w-full appearance-none pl-8 pr-7 font-semibold ${
          on ? 'border-orange-300 bg-orange-50/60 text-orange-800' : 'border-warm-200 hover:border-warm-300'
        }`}
      >
        {children}
      </select>
      <ChevronRight size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rotate-90 text-warm-400" />
    </div>
  );
}

/**
 * Tek satır araç çubuğu: arama | filtreler | aksiyonlar.
 * `onClear` verilir ve `hasActiveFilters` true ise "Temizle" düğmesi çıkar; `resultCount` sonucu gösterir.
 */
export function AdminToolbar({ search, filters, actions, className = '', onClear, hasActiveFilters, resultCount }) {
  return (
    <div className={`admin-card rounded-2xl border border-warm-200/70 bg-white p-2.5 ${className}`}>
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        {search && (
          <div className="relative min-w-0 flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-warm-400" />
            {search}
          </div>
        )}
        <div className={`flex flex-wrap items-center gap-2 ${search ? '' : 'flex-1'}`}>
          {filters}
          {onClear && hasActiveFilters && (
            <button
              type="button"
              onClick={onClear}
              className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-[13px] font-semibold text-warm-600 hover:bg-warm-100 hover:text-charcoal-900"
            >
              <RotateCcw size={13} /> Temizle
            </button>
          )}
          {resultCount != null && (
            <span className="px-1 text-xs font-medium text-warm-500 tabular-nums">{Number(resultCount).toLocaleString('tr-TR')} sonuç</span>
          )}
          {actions && <div className="flex flex-wrap items-center gap-2 lg:ml-auto">{actions}</div>}
        </div>
      </div>
    </div>
  );
}

function pageList(page, count) {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const set = new Set([1, count, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((n) => set.add(n));
  if (page >= count - 2) [count - 1, count - 2, count - 3].forEach((n) => set.add(n));
  const list = [...set].filter((n) => n >= 1 && n <= count).sort((a, b) => a - b);
  const out = [];
  list.forEach((n, i) => {
    if (i && n - list[i - 1] > 1) out.push(`gap${n}`);
    out.push(n);
  });
  return out;
}

/**
 * Tablo altı sayfalama. usePagination() sonucunu doğrudan yayabilirsin: <AdminPagination {...pager} />
 * Sunucu tarafı sayfalamada page/pageCount/total/pageSize ile setPage'i kendin ver.
 */
export function AdminPagination({ page, pageCount, total, pageSize, setPage, setPageSize, sizes = [10, 20, 50, 100], className = '' }) {
  if (!total) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const btn = 'grid h-8 min-w-8 place-items-center rounded-lg px-2 text-[13px] font-semibold tabular-nums transition-colors';
  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 border-t border-warm-200/70 bg-[#faf9f7] px-3 py-2 ${className}`}>
      <div className="flex items-center gap-3 text-xs text-warm-500">
        <span className="tabular-nums">
          <strong className="font-semibold text-charcoal-900">{from.toLocaleString('tr-TR')}–{to.toLocaleString('tr-TR')}</strong> / {total.toLocaleString('tr-TR')}
        </span>
        {setPageSize && (
          <label className="flex items-center gap-1.5">
            <span className="hidden sm:inline">Sayfada</span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="h-7 rounded-md border border-warm-200 bg-white px-1.5 text-xs font-semibold text-charcoal-900"
              aria-label="Sayfa başına satır"
            >
              {sizes.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {pageCount > 1 && (
        <nav className="flex items-center gap-0.5" aria-label="Sayfalar">
          <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1} aria-label="Önceki sayfa" className={`${btn} text-warm-600 hover:bg-warm-100 disabled:opacity-30`}>
            <ChevronLeft size={15} />
          </button>
          {pageList(page, pageCount).map((n) =>
            typeof n === 'string' ? (
              <span key={n} className="px-1 text-xs text-warm-400">
                …
              </span>
            ) : (
              <button
                key={n}
                type="button"
                onClick={() => setPage(n)}
                aria-current={n === page ? 'page' : undefined}
                className={`${btn} ${n === page ? 'bg-charcoal-900 text-white' : 'text-warm-700 hover:bg-warm-100'}`}
              >
                {n}
              </button>
            )
          )}
          <button type="button" onClick={() => setPage(page + 1)} disabled={page >= pageCount} aria-label="Sonraki sayfa" className={`${btn} text-warm-600 hover:bg-warm-100 disabled:opacity-30`}>
            <ChevronRight size={15} />
          </button>
        </nav>
      )}
    </div>
  );
}

/** Durum sekmeleri: [{ id, label, count }] — ör. Tümü / Okunmamış / Okunmuş */
export function AdminTabs({ tabs, value, onChange, className = '' }) {
  return (
    <div className={`inline-flex max-w-full gap-0.5 overflow-x-auto rounded-xl border border-warm-200/70 bg-white p-0.5 ${className}`} role="tablist">
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.id)}
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold transition-colors ${
              on ? 'bg-charcoal-900 text-white' : 'text-warm-600 hover:bg-warm-100 hover:text-charcoal-900'
            }`}
          >
            {t.label}
            {t.count != null && (
              <span className={`rounded-md px-1.5 text-[11px] tabular-nums ${on ? 'bg-white/15' : 'bg-warm-100 text-warm-500'}`}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

const TONES = {
  gray: 'bg-warm-100 text-warm-700',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  orange: 'bg-orange-50 text-orange-700 ring-orange-600/15',
  red: 'bg-rose-50 text-rose-700 ring-rose-600/15',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/15',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/15',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/15',
};

/** Küçük durum etiketi: <AdminBadge tone="green" dot>Yayında</AdminBadge> */
export function AdminBadge({ tone = 'gray', dot = false, children, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ring-black/5 ${TONES[tone] || TONES.gray} ${className}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />}
      {children}
    </span>
  );
}

const ICON_TONES = {
  default: 'text-warm-500 hover:bg-warm-100 hover:text-charcoal-900',
  danger: 'text-warm-500 hover:bg-rose-50 hover:text-rose-600',
  brand: 'text-warm-500 hover:bg-orange-50 hover:text-orange-600',
  success: 'text-warm-500 hover:bg-emerald-50 hover:text-emerald-600',
};

/** Satır içi ikon düğmesi; `label` hem tooltip hem ekran okuyucu metnidir. */
export function AdminIconButton({ icon: Icon, label, onClick, tone = 'default', to, href, disabled, active, className = '' }) {
  const cls = `grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors disabled:pointer-events-none disabled:opacity-40 ${
    active ? 'bg-orange-50 text-orange-600' : ICON_TONES[tone] || ICON_TONES.default
  } ${className}`;
  if (to) {
    return (
      <Link to={to} title={label} aria-label={label} className={cls} target="_blank" rel="noopener noreferrer">
        <Icon size={15} />
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} title={label} aria-label={label} className={cls} target="_blank" rel="noopener noreferrer">
        <Icon size={15} />
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} disabled={disabled} className={cls}>
      <Icon size={15} />
    </button>
  );
}

/** Seçim yapılınca altta beliren toplu işlem çubuğu. */
export function AdminBulkBar({ count, onClear, children }) {
  if (!count) return null;
  return (
    <div className="sticky bottom-3 z-20 mx-auto flex w-fit max-w-full flex-wrap items-center gap-2 rounded-2xl bg-charcoal-900 px-3 py-2 text-sm text-white shadow-soft-xl">
      <span className="px-1 font-semibold tabular-nums">{count} seçili</span>
      <span className="h-5 w-px bg-white/15" />
      {children}
      <button type="button" onClick={onClear} className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[13px] font-semibold text-white/70 hover:bg-white/10 hover:text-white">
        <X size={14} /> Bırak
      </button>
    </div>
  );
}

/** Toplu işlem çubuğundaki koyu zemin butonu. */
export function AdminBulkButton({ icon: Icon, children, onClick, tone = 'default', disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold transition-colors disabled:opacity-40 ${
        tone === 'danger' ? 'text-rose-300 hover:bg-rose-500/20 hover:text-rose-200' : 'text-white hover:bg-white/10'
      }`}
    >
      {Icon && <Icon size={14} />}
      {children}
    </button>
  );
}

/** Modal / form içinde başlıklı bölüm: formları "Temel bilgiler", "Görseller", "SEO" gibi parçalara ayırır. */
export function AdminFormSection({ title, description, children, className = '' }) {
  return (
    <section className={`border-b border-warm-200/70 py-4 first:pt-0 last:border-0 last:pb-0 ${className}`}>
      {(title || description) && (
        <div className="mb-3">
          {title && <h3 className="text-[13px] font-bold text-charcoal-900">{title}</h3>}
          {description && <p className="mt-0.5 text-xs text-warm-500">{description}</p>}
        </div>
      )}
      <div className="space-y-3">{children}</div>
    </section>
  );
}

/** Etiket + açıklama + hata ile form alanı sarmalayıcısı. */
export function AdminField({ label, hint, error, required, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {label && (
        <span className="mb-1 block text-xs font-semibold text-warm-700">
          {label}
          {required && <span className="ml-0.5 text-orange-600">*</span>}
        </span>
      )}
      {children}
      {error ? <span className="mt-1 block text-xs font-medium text-rose-600">{error}</span> : hint ? <span className="mt-1 block text-xs text-warm-500">{hint}</span> : null}
    </label>
  );
}

/** Form girdileri için ortak sınıf: <input className={adminInput} /> */
export const adminInput =
  'w-full rounded-lg border border-warm-200 bg-white px-3 py-2 text-[13px] text-charcoal-900 placeholder-warm-400 transition-colors hover:border-warm-300 focus:outline-none';
