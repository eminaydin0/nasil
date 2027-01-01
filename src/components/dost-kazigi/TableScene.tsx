import { useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Bot, Shuffle } from 'lucide-react';
import { swapSeats, type Order, type Sitter } from '../../lib/seating';
import { shuffle } from '../../lib/shuffle.js';
import own from './Lobby.module.css';

const SPOTS: Record<number, string[]> = { 2: ['bottom', 'top'], 3: ['bottom', 'right', 'top'], 4: ['bottom', 'right', 'top', 'left'] };

/** Kuşbakışı sandalye; sırtlığı altta, CSS oturduğu kenara göre çevirir. */
const Chair = () => (
  <svg className={own.chair} viewBox="0 0 64 64" aria-hidden>
    <rect x="9" y="6" width="46" height="46" rx="12" fill="#5d3a24" stroke="#1c110b" strokeWidth="1.5" />
    <rect className={own.cushion} x="14" y="10" width="36" height="37" rx="9" />
    <path d="M7 47q25 17 50 0" fill="none" stroke="#1c110b" strokeWidth="11" strokeLinecap="round" />
    <path d="M7 47q25 17 50 0" fill="none" stroke="#8a5a38" strokeWidth="8" strokeLinecap="round" />
    <path d="M9 46q23 14.5 46 0" fill="none" stroke="#b98254" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

/** İnce belli çay: cam tabakta, kaşığı yanında; biraz yukarıdan */
const Tea = () => (
  <svg className={own.tea} viewBox="0 0 48 56" aria-hidden>
    <ellipse cx="25" cy="47" rx="22" ry="8" fill="rgba(0,0,0,.35)" />
    <ellipse cx="24" cy="44" rx="22" ry="8" fill="#f6eedc" />
    <ellipse cx="24" cy="43.4" rx="17" ry="5.6" fill="none" stroke="#b3261e" strokeWidth="1.3" />
    <path d="M13 6c0 11 5 12.5 5 19s-4.5 8-4.5 13c0 4.5 4 6.5 10.5 6.5s10.5-2 10.5-6.5c0-5-4.5-6.5-4.5-13s5-8 5-19z" fill="#f3e9d6" fillOpacity=".38" stroke="#fff" strokeOpacity=".75" strokeWidth="1.2" />
    <path d="M14.3 14c1 5.5 4.5 6.5 4.5 11.5 0 6.5-4.3 8-4.3 12.5 0 3.6 3.5 5.3 9.5 5.3s9.5-1.7 9.5-5.3c0-4.5-4.3-6-4.3-12.5 0-5 3.5-6 4.5-11.5z" fill="#a83a12" />
    <ellipse cx="24" cy="14" rx="9.7" ry="2.4" fill="#d9652a" />
    <path d="M17.5 17c.8 3 3 5 3 8.5 0 5-3.3 8-3.3 12" fill="none" stroke="#ffd9a8" strokeOpacity=".7" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M36 42l9-4" stroke="#c9ced2" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export type Seating = {
  sitters: Sitter[] | null; // null: masadakiler daha bilinmiyor
  me: string;
  paired?: boolean; // karşılıklı oturanlar ortak mı
  onOrder?: (order: Order) => void; // masayı kuran: herkesin yerini değiştirir
  onSit?: (seat: number) => void; // misafir: yalnız bir botun yerine geçer
};
type Props = Seating & { title: string; cards: ReactNode };

/**
 * Giriş masası: oyunun adı, ortadaki kartlar ve sandalyeler. Yer ve eş seçimi de sandalyeye dokunarak burada yapılır.
 * Oyundaki gibi herkes kendini altta görür.
 */
export default function TableScene({ title, cards, sitters, me, paired = false, onOrder, onSit }: Props) {
  const still = Boolean(useReducedMotion());
  const [picked, setPicked] = useState<number | null>(null);
  const seats = sitters ?? [];
  const count = seats.length;
  const mine = Math.max(0, seats.findIndex((s) => s.id === me));
  const partner = paired && count === 4 ? (mine + 2) % 4 : -1;
  const order = seats.map((s) => s.id);
  const label = (s: Sitter) => (s.id === me ? 'Sen' : s.name);
  const from = onOrder && !paired && picked !== null && picked < count ? picked : null;

  /** Sandalyeye dokununca olacak iş ve altındaki yazısı; yoksa sandalye düğme değildir. */
  const actionFor = (seat: number): { note: string; run: () => void } | null => {
    const sitter = seats[seat];
    if (onSit) return sitter.isBot ? { note: 'buraya geç', run: () => onSit(seat) } : null;
    if (!onOrder) return null;
    if (paired) {
      const same = sitter.isBot && seats[partner]?.isBot; // iki bot yer değişse bir şey fark etmez
      return seat === mine || seat === partner || same ? null : { note: 'ortak yap', run: () => onOrder(swapSeats(order, seat, partner)) };
    }
    if (from === null) return { note: 'taşı', run: () => setPicked(seat) };
    if (from === seat) return { note: 'vazgeç', run: () => setPicked(null) };
    if (sitter.isBot && seats[from].isBot) return null;
    return {
      note: 'buraya',
      run: () => {
        setPicked(null);
        onOrder(swapSeats(order, from, seat));
      },
    };
  };

  return (
    <div className={own.scene}>
      <div className={own.table}>
        <h1>{title}</h1>
        <div className={own.cards} aria-hidden>
          {cards}
        </div>
      </div>
      <ul className={own.sitters} aria-label="Masadakiler">
        {seats.map((s, seat) => {
          const action = actionFor(seat);
          const note = action?.note ?? (seat === partner ? 'ortağın' : '');
          const Tag = action ? 'button' : 'div';
          return (
            <motion.li
              key={s.id ?? s.name}
              layout={still ? false : 'position'}
              transition={{ duration: 0.45, ease: [0.3, 0.8, 0.3, 1] }}
              data-spot={SPOTS[count][(seat - mine + count) % count]}
              data-team={paired ? ((seat - mine + count) % 2 ? 'rakip' : 'biz') : undefined}
            >
              <Tag {...(action ? { type: 'button' as const, onClick: action.run, 'aria-label': `${label(s)}${s.isBot ? ' (bot)' : ''}: ${action.note}` } : {})} className={`${own.seat} ${from === seat ? own.picked : ''} ${from !== null && from !== seat && action ? own.open : ''}`}>
                <span className={own.body}>
                  <Chair />
                  <i className={own.token} data-bot={s.isBot || undefined} aria-hidden>
                    {s.isBot ? <Bot /> : label(s).charAt(0).toLocaleUpperCase('tr')}
                  </i>
                </span>
                <span className={own.plate}>
                  <b>{label(s)}</b>
                  {note ? <small data-act={Boolean(action) || undefined}>{note}</small> : null}
                </span>
              </Tag>
              <Tea />
            </motion.li>
          );
        })}
      </ul>
      {onOrder ? (
        <button
          type="button"
          className={own.mix}
          aria-label="Yerleri karıştır"
          title="Yerleri karıştır"
          onClick={() => {
            setPicked(null);
            onOrder(shuffle(order));
          }}
        >
          <Shuffle size={19} aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
