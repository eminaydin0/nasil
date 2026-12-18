import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, CornerDownLeft } from 'lucide-react';
import { ADMIN_NAV_ITEMS, QUICK_ACTIONS, foldSearch } from './adminNav';

const ENTRIES = [
  ...QUICK_ACTIONS.map((a) => ({ ...a, kind: 'action', group: 'Hızlı işlem' })),
  ...ADMIN_NAV_ITEMS.map((i) => ({ ...i, kind: 'tab', group: 'Sayfaya git' })),
];

function matches(entry, q) {
  if (!q) return true;
  const hay = foldSearch(`${entry.label} ${entry.hint || ''} ${entry.keywords || ''}`);
  return foldSearch(q)
    .split(/\s+/)
    .filter(Boolean)
    .every((part) => hay.includes(part));
}

/**
 * Ctrl+K / ⌘K ile açılan hızlı arama: sayfaya git ya da "yeni haber" gibi işlemi başlat.
 * Açılıp kapanırken üst bileşen `key` verir; böylece her açılışta arama temiz başlar.
 */
function PaletteDialog({ onClose, onGo, onAction, badges }) {
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const results = useMemo(
    () =>
      ENTRIES.filter((e) => matches(e, query)).map((e, i, list) => ({
        ...e,
        header: i === 0 || list[i - 1].group !== e.group ? e.group : null,
      })),
    [query]
  );
  const active = Math.min(cursor, Math.max(results.length - 1, 0));

  useEffect(() => {
    inputRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const run = (entry) => {
    if (!entry) return;
    onClose();
    if (entry.kind === 'tab') onGo(entry.id);
    else onAction(entry.id);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((active + 1) % Math.max(results.length, 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((active - 1 + results.length) % Math.max(results.length, 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(results[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-start justify-center px-3 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Hızlı arama">
      <button type="button" aria-label="Kapat" onClick={onClose} className="absolute inset-0 bg-charcoal-950/50 backdrop-blur-sm" />
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-warm-200/70 bg-white shadow-soft-xl">
        <div className="flex items-center gap-2.5 border-b border-warm-200/70 px-4">
          <Search size={18} className="shrink-0 text-warm-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Sayfa ya da işlem ara… (ör. haber, mesaj, kelime)"
            className="h-14 w-full bg-transparent text-[15px] text-charcoal-900 outline-none placeholder:text-warm-400"
            aria-label="Ara"
          />
          <kbd className="hidden rounded-md border border-warm-200 px-1.5 py-0.5 text-[10px] font-semibold text-warm-500 sm:block">Esc</kbd>
        </div>

        <ul ref={listRef} className="max-h-[55vh] overflow-y-auto p-2" role="listbox">
          {results.length === 0 && (
            <li className="px-3 py-8 text-center text-sm text-warm-500">“{query}” için bir şey bulamadım</li>
          )}
          {results.map((entry, index) => {
            const Icon = entry.icon;
            const { header } = entry;
            const badge = entry.kind === 'tab' ? badges?.[entry.id] : 0;
            return (
              <li key={`${entry.kind}-${entry.id}`}>
                {header && (
                  <div className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.14em] text-warm-400">{header}</div>
                )}
                <button
                  type="button"
                  data-index={index}
                  role="option"
                  aria-selected={index === active}
                  onMouseMove={() => setCursor(index)}
                  onClick={() => run(entry)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                    index === active ? 'bg-orange-50 text-charcoal-900' : 'text-warm-800'
                  }`}
                >
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                      index === active ? 'bg-orange-500 text-white' : 'bg-warm-100 text-warm-600'
                    }`}
                  >
                    <Icon size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{entry.label}</span>
                    {entry.hint && <span className="block truncate text-xs text-warm-500">{entry.hint}</span>}
                  </span>
                  {badge > 0 && (
                    <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[10px] font-bold text-white">{badge}</span>
                  )}
                  {index === active && <CornerDownLeft size={14} className="shrink-0 text-warm-400" />}
                </button>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-4 border-t border-warm-200/70 bg-cream-50 px-4 py-2 text-[11px] text-warm-500">
          <span>
            <kbd className="font-semibold">↑↓</kbd> seç
          </span>
          <span>
            <kbd className="font-semibold">Enter</kbd> aç
          </span>
          <span className="ml-auto">
            <kbd className="font-semibold">Ctrl/⌘ K</kbd> her yerden açar
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function AdminCommandPalette({ open, ...props }) {
  if (!open) return null;
  return <PaletteDialog {...props} />;
}
