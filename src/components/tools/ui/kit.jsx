import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { loadRoster } from './roster';
import { tint } from './tint';

/**
 * Alttan açılan pencere. Portal kullanmaz: tam ekran modunda tarayıcı yalnızca
 * sahnenin içindekileri gösterir.
 */
export function Sheet({ title, onClose, children, footer }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement;
    ref.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') closeRef.current();
      if (event.key !== 'Tab') return;
      const items = ref.current?.querySelectorAll('button:not(:disabled), input, textarea, select, a[href]');
      if (!items?.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, []);

  return (
    <div className="tk-scrim" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="tk-sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="tk-sheet-head">
          <h2>{title}</h2>
          <button type="button" className="tk-iconbtn tk-iconbtn--bare" onClick={onClose} aria-label="Kapat">
            <X size={20} aria-hidden />
          </button>
        </div>
        <div className="tk-sheet-body">{children}</div>
        {footer ? <div className="tk-sheet-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

export function ConfirmSheet({ title, text, confirmText, onConfirm, onClose }) {
  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="tk-btn tk-btn--quiet" onClick={onClose}>
            Vazgeç
          </button>
          <button
            type="button"
            className="tk-btn tk-btn--main"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmText}
          </button>
        </>
      }
    >
      <p className="tk-note">{text}</p>
    </Sheet>
  );
}

/** options: [{ value, label }] */
export function Segment({ label, options, value, onChange, disabled }) {
  return (
    <div className="tk-seg" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          disabled={disabled}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ label, checked, onChange }) {
  return (
    <button type="button" className="tk-switch" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}>
      {label}
      <i aria-hidden />
    </button>
  );
}

/** Daha önce yazılmış isimler; dokununca eklenir. */
export function RosterChips({ exclude = [], onPick, limit = 10 }) {
  const roster = useMemo(() => loadRoster(), []);
  const taken = new Set(exclude.map((name) => name.trim()));
  const names = roster.filter((name) => !taken.has(name)).slice(0, limit);
  if (!names.length) return null;
  return (
    <div>
      <span className="tk-label">Son oynayanlar</span>
      <div className="tk-chips">
        {names.map((name) => (
          <button key={name} type="button" className="tk-chip" onClick={() => onPick(name)}>
            <Plus size={14} aria-hidden />
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Oyuncu adları: boş kutuya önceki oyuncular tek dokunuşla girer. */
export function NameFields({ names, onChange, min = 2, max = 8, noun = 'Oyuncu', addLabel = 'Oyuncu ekle' }) {
  const set = (index, value) => onChange(names.map((name, i) => (i === index ? value.slice(0, 20) : name)));
  const pick = (value) => {
    const empty = names.findIndex((name) => !name.trim());
    if (empty >= 0) set(empty, value);
    else if (names.length < max) onChange([...names, value]);
  };
  return (
    <div className="tk-stack">
      <div className="tk-names">
        {names.map((name, index) => (
          <div className="tk-name" key={index}>
            <span className="tk-dot" style={tint(index)} aria-hidden />
            <input
              className="tk-input"
              value={name}
              onChange={(event) => set(index, event.target.value)}
              placeholder={`${noun} ${index + 1}`}
              aria-label={`${noun} ${index + 1} adı`}
              autoComplete="off"
              enterKeyHint="next"
            />
            {names.length > min ? (
              <button
                type="button"
                className="tk-iconbtn tk-iconbtn--bare"
                onClick={() => onChange(names.filter((_, i) => i !== index))}
                aria-label={`${name || `${noun} ${index + 1}`} çıkar`}
              >
                <X size={18} aria-hidden />
              </button>
            ) : null}
          </div>
        ))}
      </div>
      {names.length < max ? (
        <button type="button" className="tk-btn tk-btn--quiet" onClick={() => onChange([...names, ''])}>
          <Plus size={17} aria-hidden />
          {addLabel}
        </button>
      ) : null}
      <RosterChips exclude={names} onPick={pick} />
    </div>
  );
}

const CONFETTI = ['#c5301f', '#1d5fa9', '#f7eedc', '#e8a21c', '#ff6b1a'];

export function Confetti() {
  const [pieces] = useState(() =>
    Array.from({ length: 36 }, (_, i) => ({
      left: `${Math.random() * 100}%`,
      background: CONFETTI[i % CONFETTI.length],
      animationDelay: `${Math.random() * 0.5}s`,
      '--dx': `${Math.round(Math.random() * 120 - 60)}px`,
      '--rot': `${Math.round(Math.random() * 900)}deg`,
    }))
  );
  return (
    <div className="tk-confetti" aria-hidden>
      {pieces.map((style, i) => (
        <i key={i} style={style} />
      ))}
    </div>
  );
}
