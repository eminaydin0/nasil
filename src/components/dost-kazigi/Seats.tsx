import { useState } from 'react';
import { swapSeats, type Order, type Sitter } from '../../lib/seating';
import { shuffle } from '../../lib/shuffle.js';
import css from './DostKazigi.module.css';

const SPOTS: Record<number, string[]> = { 2: ['bottom', 'top'], 3: ['bottom', 'right', 'top'], 4: ['bottom', 'right', 'top', 'left'] };

type Props = {
  sitters: Sitter[];
  me: string;
  paired?: boolean; // karşılıklı oturanlar ortak mı
  onOrder?: (order: Order) => void; // masayı kuran: herkesin yerini değiştirir
  onSit?: (seat: number) => void; // misafir: yalnız bir botun yerine geçer
};

/** Koltuk seçimi: masanın kuşbakışı çizimi. Oyun başlayınca herkes kendini altta görür, komşular ve ortaklar aynı kalır. */
export default function Seats({ sitters, me, paired = false, onOrder, onSit }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const order = sitters.map((s) => s.id);
  const label = (s: Sitter) => (s.id === me ? 'Sen' : s.name);
  const from = picked !== null && picked < sitters.length ? picked : null;

  const tap = (seat: number) => {
    if (onSit) return onSit(seat);
    if (from === null) return setPicked(seat);
    if (from !== seat) onOrder?.(swapSeats(order, from, seat));
    return setPicked(null);
  };
  const hint = onSit
    ? sitters.some((s) => s.isBot)
      ? 'Bir botun yerine dokunursan oraya geçersin.'
      : 'Yerleri masayı kuran değiştirebilir.'
    : from === null
      ? 'Yer değiştirmek için iki kişiye sırayla dokun.'
      : `${label(sitters[from])} kiminle yer değiştirsin?`;

  return (
    <section className={css.seats} aria-label="Koltuklar">
      <h2>{paired ? 'Kim kiminle eş?' : 'Kim nereye otursun?'}</h2>
      <div className={css.plan} data-count={sitters.length}>
        <span className={css.planTable} aria-hidden />
        {sitters.map((s, seat) => (
          <button
            key={seat}
            type="button"
            className={css.chair}
            data-spot={SPOTS[sitters.length][seat]}
            data-team={paired ? seat % 2 : undefined}
            aria-pressed={onOrder ? from === seat : undefined}
            aria-label={`${seat + 1}. koltuk: ${label(s)}${s.isBot ? ', bot' : ''}`}
            disabled={onSit ? !s.isBot : false}
            onClick={() => tap(seat)}
          >
            <b>{label(s)}</b>
            {s.isBot ? <small>bot</small> : null}
          </button>
        ))}
      </div>
      <p role="status">{hint}</p>
      <p>
        {paired ? (
          <>
            <b>{`${label(sitters[0])} + ${label(sitters[2])}`}</b> karşısında <b>{`${label(sitters[1])} + ${label(sitters[3])}`}</b>
          </>
        ) : (
          `Oyun sırası: ${sitters.map(label).join(' → ')}`
        )}
      </p>
      {onOrder ? (
        <button
          type="button"
          className={css.link}
          onClick={() => {
            setPicked(null);
            onOrder(shuffle(order));
          }}
        >
          Rastgele dağıt
        </button>
      ) : null}
    </section>
  );
}
