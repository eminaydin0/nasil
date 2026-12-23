import type { ReactNode } from 'react';
import { MAX_PLAYERS, MIN_PLAYERS, ROUND_OPTIONS } from '../../lib/dostKazigi/config';
import { createDeck } from '../../lib/dostKazigi/engine';
import { CardBack, CardFace } from './PlayingCard';
import css from './DostKazigi.module.css';

const deck = createDeck();
const SCATTER = ['S13', 'H3', 'D12'].map((id) => deck.find((card) => card.id === id)!);
const SIZES = Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => MIN_PLAYERS + i);

function Choice({ legend, name, value, options, unit, onChange }: { legend: string; name: string; value: number; options: number[]; unit: string; onChange: (n: number) => void }) {
  return (
    <fieldset className={css.choice}>
      <legend>{legend}</legend>
      <div>
        {options.map((n) => (
          <label key={n}>
            <input type="radio" name={name} checked={value === n} onChange={() => onChange(n)} />
            <span>
              {n} {unit}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type Props = { size: number; rounds: number; people: number; onSize: (n: number) => void; onRounds: (n: number) => void; onStart: () => void; onFriends: () => void; onRules: () => void; children?: ReactNode };

/** Giriş ekranı. people: masadaki insan sayısı; oyuncu sayısı bunun altına inemez. */
export default function Menu({ size, rounds, people, onSize, onRounds, onStart, onFriends, onRules, children }: Props) {
  return (
    <div className={css.menu}>
      <div className={css.hero}>
        <h1>
          Dost
          <br />
          Kazığı
        </h1>
        <div className={css.scatter} aria-hidden>
          <CardBack />
          {SCATTER.map((card) => (
            <CardFace key={card.id} card={card} hidden />
          ))}
        </div>
      </div>
      <Choice legend="Kaç kişi?" name="dk-size" unit="kişi" value={size} options={SIZES.filter((n) => n >= people)} onChange={onSize} />
      <Choice legend="Kaç tur?" name="dk-rounds" unit="tur" value={rounds} options={ROUND_OPTIONS} onChange={onRounds} />
      {children}
      <button type="button" className={css.primary} onClick={onStart}>
        Masaya otur
      </button>
      <button type="button" className={css.secondary} onClick={onFriends}>
        Arkadaşlarınla online oyna
      </button>
      <button type="button" className={css.link} onClick={onRules}>
        Nasıl oynanır?
      </button>
    </div>
  );
}
