import { createDeck } from '../../lib/batak/engine';
import { CardBack, CardFace } from '../dost-kazigi/PlayingCard';
import { drop } from '../dost-kazigi/drop';
import own from '../dost-kazigi/Lobby.module.css';

const deck = createDeck();
const find = (id: string) => deck.find((card) => card.id === id)!;

/** Giriş masasının ortası: kupa Asını kesen küçücük koz; yanlarında deste ve Kral. */
export default function SceneCards() {
  return (
    <>
      <span>
        <span style={drop(0, -9)}>
          <CardBack />
        </span>
        <span style={drop(1, -3, 5, -3)}>
          <CardBack />
        </span>
      </span>
      <span style={{ zIndex: 1, marginInline: 'calc(var(--w) * 0.3)' }}>
        <CardFace card={find('H1')} hidden plain style={drop(2, -8, -18, -2)} />
        <CardFace card={find('S2')} className={own.slam} hidden plain style={drop(4, 11, 22, 8)} />
      </span>
      <span>
        <CardFace card={find('D13')} hidden plain style={drop(3, 7)} />
      </span>
    </>
  );
}
