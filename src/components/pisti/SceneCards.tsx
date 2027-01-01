import { createDeck } from '../../lib/pisti/engine';
import { CardBack, CardFace } from '../dost-kazigi/PlayingCard';
import { drop } from '../dost-kazigi/drop';
import own from '../dost-kazigi/Lobby.module.css';

const deck = createDeck();
const find = (id: string) => deck.find((card) => card.id === id)!;

/** Giriş masasının ortası: tek yedilinin üstüne inen yedili, yani pişti; yanlarında deste ve Vale. */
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
        <CardFace card={find('S7')} hidden plain style={drop(2, 9, 12)} />
        <CardFace card={find('H7')} className={own.slam} hidden plain style={drop(4, -11, -16, 10)} />
      </span>
      <span>
        <CardFace card={find('D11')} hidden plain style={drop(3, 7)} />
      </span>
    </>
  );
}
