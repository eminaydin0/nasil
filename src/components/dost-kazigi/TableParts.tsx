import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Bot } from 'lucide-react';
import { CardBack } from './PlayingCard';
import css from './DostKazigi.module.css';

/** Oyuncu: yuvarlak jeton, ad ve puan satırı. Sıra ondaysa jetonun çevresinde sarı halka döner (.turn). */
export function SeatHead({ name, bot, children }: { name: string; bot: boolean; children?: ReactNode }) {
  return (
    <div className={css.info}>
      <i className={css.token} data-bot={bot || undefined} aria-hidden>
        {bot ? <Bot /> : name.charAt(0).toLocaleUpperCase('tr')}
      </i>
      <div>
        <strong className={css.name}>{name}</strong>
        <div>{children}</div>
      </div>
    </div>
  );
}

/** Değişince kısa bir an büyüyen sayı */
export const Tick = ({ value }: { value: number }) => (
  <b key={value} className={css.tick}>
    {value}
  </b>
);

/** Rakibin kapalı eli, yelpaze gibi. Dıştaki span'ı dağıtım ve uçuş oynatır, eğim içeridedir. */
export function BackFan({ seat, count }: { seat: number; count: number }) {
  return (
    <span className={css.backs} data-hand={seat} role="img" aria-label={`Elinde ${count} kart`}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} style={{ '--fan': i - (count - 1) / 2 } as CSSProperties}>
          <CardBack className={css.mini} />
        </span>
      ))}
    </span>
  );
}

/** Deste: kart azaldıkça incelir. */
export function Deck({ count }: { count: number }) {
  return (
    <div className={css.deck} role="img" aria-label={`Destede ${count} kart`}>
      <div className={css.stack} data-deck>
        {count ? Array.from({ length: Math.min(5, Math.ceil(count / 8)) }, (_, i) => <CardBack key={i} />) : <span className={css.empty} />}
      </div>
      <span>{count ? <>Deste <b>{count}</b></> : 'Deste bitti'}</span>
    </div>
  );
}

/** Masanın lambası: ışık, sırası gelen oyuncunun üstüne kayar. */
export function Lamp({ turn }: { turn: number | null }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const light = ref.current;
    const table = light?.closest('[data-count]'); // ilk açılışta masanın ref'i daha bağlanmamış olur
    if (!light || !table) return;
    const box = table.getBoundingClientRect();
    const seat = turn === null ? null : table.querySelector(`[data-seat="${turn}"]`)?.getBoundingClientRect();
    light.style.left = seat ? `${((seat.left + seat.width / 2 - box.left) / box.width) * 100}%` : '50%';
    light.style.top = seat ? `${((seat.top + seat.height / 2 - box.top) / box.height) * 100}%` : '45%';
  }, [turn]);
  return (
    <span className={css.glow} aria-hidden>
      <span ref={ref} className={css.lamp} />
    </span>
  );
}
