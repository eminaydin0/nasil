import type { CSSProperties, ReactNode } from 'react';
import { LEVELS, SIZES, TARGETS } from '../../lib/pisti/config';
import { createDeck } from '../../lib/pisti/engine';
import type { Level } from '../../lib/pisti/types';
import { CardBack, CardFace } from '../dost-kazigi/PlayingCard';
import css from '../dost-kazigi/DostKazigi.module.css';
import own from './Pisti.module.css';

const deck = createDeck();
// Giriş resmi: tek yedilinin üstüne yedili, yani pişti; yanında Vale
const SCATTER = ['S7', 'H7', 'D11'].map((id) => deck.find((card) => card.id === id)!);
const SIZE_LABELS: Record<number, string> = { 2: 'Tekli, 2 kişi', 4: 'Eşli, 4 kişi' };

type Option<T> = { value: T; label: string };
function Choice<T extends string | number>({ legend, name, value, options, onChange }: { legend: string; name: string; value: T; options: Option<T>[]; onChange: (value: T) => void }) {
  return (
    <fieldset className={`${css.choice} ${own.wide}`} style={{ '--n': options.length } as CSSProperties}>
      <legend>{legend}</legend>
      <div>
        {options.map((option) => (
          <label key={option.value}>
            <input type="radio" name={name} checked={value === option.value} onChange={() => onChange(option.value)} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type Props = {
  size: number;
  target: number;
  level: Level;
  people: number; // masadaki insan sayısı; ikiden çoksa masa eşli olur
  bots: boolean; // boş koltuk var mı: yoksa rakip seviyesi sorulmaz
  onSize: (n: number) => void;
  onTarget: (n: number) => void;
  onLevel: (level: Level) => void;
  onStart: () => void;
  onFriends: () => void;
  onRules: () => void;
  children?: ReactNode;
};

export default function Menu({ size, target, level, people, bots, onSize, onTarget, onLevel, onStart, onFriends, onRules, children }: Props) {
  return (
    <div className={css.menu}>
      <div className={css.hero}>
        <h1>Pişti</h1>
        <div className={css.scatter} aria-hidden>
          <CardBack />
          {SCATTER.map((card) => (
            <CardFace key={card.id} card={card} hidden plain />
          ))}
        </div>
      </div>
      <Choice legend="Nasıl oynayacaksın?" name="pisti-size" value={size} options={SIZES.filter((n) => n === 4 || people <= 2).map((n) => ({ value: n, label: SIZE_LABELS[n] }))} onChange={onSize} />
      {size === 4 ? <p className={own.partner}>Karşında oturan ortağındır; topladığınız kartlar ve puanınız birdir.</p> : null}
      <Choice legend="Kaç puana kadar?" name="pisti-target" value={target} options={TARGETS.map((n) => ({ value: n, label: `${n} puan` }))} onChange={onTarget} />
      {bots ? <Choice legend="Bilgisayar nasıl oynasın?" name="pisti-level" value={level} options={LEVELS.map((l) => ({ value: l.id, label: l.label }))} onChange={onLevel} /> : null}
      {children}
      <button type="button" className={css.primary} onClick={onStart}>
        Masaya otur
      </button>
      <button type="button" className={css.secondary} onClick={onFriends}>
        Arkadaşınla online oyna
      </button>
      <button type="button" className={css.link} onClick={onRules}>
        Nasıl oynanır?
      </button>
    </div>
  );
}
