import { createDeck } from '../../../lib/pisti/engine';
import { CardFace } from '../../dost-kazigi/PlayingCard';
import css from './Yazboz.module.css';

const deck = createDeck();
const CARDS = ['S1', 'H13', 'D12', 'C11'].map((id) => deck.find((card) => card.id === id)).filter(Boolean);
const TILES = { 101: ['1', '0', '1'], okey: ['O', 'K', 'E', 'Y'], skor: ['S', 'K', 'O', 'R'] };

/** Kâğıdın arkasında duran ıstaka: okey taşları, batakta kartlar. Yalnız süs. */
export default function Rack({ variant }) {
  return (
    <div className={css.rack} aria-hidden>
      {variant === 'batak' ? (
        <div className={css.fan}>
          {CARDS.map((card, i) => (
            <span key={card.id} style={{ '--i': i - (CARDS.length - 1) / 2 }}>
              <CardFace card={card} hidden plain />
            </span>
          ))}
        </div>
      ) : (
        <div className={css.tiles}>
          {TILES[variant].map((mark, i) => (
            <i key={i} style={{ '--c': `var(--tk-c${i % 4})`, '--i': i }}>
              {mark}
            </i>
          ))}
        </div>
      )}
    </div>
  );
}
