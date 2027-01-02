import { useMemo } from 'react';
import { Plus, X } from 'lucide-react';
import { cleanScore, VARIANTS } from '../../../lib/scorepad';
import { Segment } from '../ui/kit';
import { loadRoster } from '../ui/roster';
import css from './Yazboz.module.css';

/** Kalemle atılmış daire: seçilen ya da önde olan. */
export const Circle = () => (
  <svg className={css.circle} viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden>
    <path d="M62 5C34 1 5 11 4 31c-1 18 24 25 49 24 26-1 44-11 43-28C95 11 70 3 40 8" pathLength="1" />
  </svg>
);

/** Oyuncu adları kâğıdın satırlarına yazılır; önceki oyuncular tek dokunuşla girer. */
export function NameLines({ names, onChange, min, max, noun }) {
  const roster = useMemo(() => loadRoster(), []);
  const taken = new Set(names.map((name) => name.trim()));
  const old = roster.filter((name) => !taken.has(name)).slice(0, 6);
  const set = (index, value) => onChange(names.map((name, i) => (i === index ? value.slice(0, 20) : name)));
  const pick = (value) => {
    const empty = names.findIndex((name) => !name.trim());
    if (empty >= 0) set(empty, value);
    else if (names.length < max) onChange([...names, value]);
  };
  const room = names.length < max || names.some((name) => !name.trim());
  return (
    <div className={css.lines}>
      <ol>
        {names.map((name, index) => (
          <li key={index}>
            <span aria-hidden>{index + 1}.</span>
            <input
              value={name}
              onChange={(event) => set(index, event.target.value)}
              placeholder={`${noun} ${index + 1}`}
              aria-label={`${noun} ${index + 1} adı`}
              autoComplete="off"
              enterKeyHint="next"
            />
            {names.length > min ? (
              <button type="button" onClick={() => onChange(names.filter((_, i) => i !== index))} aria-label={`${name || `${noun} ${index + 1}`} çıkar`}>
                <X size={18} aria-hidden />
              </button>
            ) : null}
          </li>
        ))}
      </ol>
      {names.length < max || (old.length && room) ? (
        <div className={css.more}>
          {names.length < max ? (
            <button type="button" onClick={() => onChange([...names, ''])}>
              <Plus size={16} aria-hidden />
              Oyuncu ekle
            </button>
          ) : null}
          {room
            ? old.map((name) => (
                <button key={name} type="button" className={css.old} onClick={() => pick(name)}>
                  {name}
                </button>
              ))
            : null}
        </div>
      ) : null}
    </div>
  );
}

const Row = ({ label, children }) => (
  <div className={css.row}>
    <span>{label}</span>
    {children}
  </div>
);

/** Oyunun kuralları: fişin satırları, seçilen daire içine alınır. */
export function Rules({ variant, pad, onChange, running = false }) {
  const spec = VARIANTS[variant];
  return (
    <div className={css.rules}>
      {spec.limits ? (
        <Row label="Kaç el?">
          <Segment label="El sayısı" value={pad.limit} onChange={(limit) => onChange({ limit })} options={spec.limits.map((n) => ({ value: n, label: n || '∞' }))} />
        </Row>
      ) : null}
      {spec.start && !running ? (
        <Row label="Kaçtan başlıyor?">
          <Segment label="Başlangıç puanı" value={pad.start} onChange={(start) => onChange({ start })} options={[20, 30, 40].map((n) => ({ value: n, label: n }))} />
          <input
            className={css.other}
            inputMode="numeric"
            aria-label="Başka bir başlangıç puanı"
            value={pad.start || ''}
            onChange={(event) => onChange({ start: Math.max(0, cleanScore(event.target.value.replace(/\D/g, '').slice(0, 4))) })}
            onBlur={() => pad.start || onChange({ start: spec.start })}
          />
        </Row>
      ) : null}
      {spec.order ? (
        <Row label="Kim kazanır?">
          <Segment
            label="Kazanma kuralı"
            value={pad.low}
            onChange={(low) => onChange({ low })}
            options={[
              { value: false, label: 'En yüksek' },
              { value: true, label: 'En düşük' },
            ]}
          />
        </Row>
      ) : null}
    </div>
  );
}
