import { createDeck } from '../../lib/dostKazigi/engine';
import { CardFace } from './PlayingCard';
import { drop } from './drop';
import own from './Lobby.module.css';

const deck = createDeck();
const find = (id: string) => deck.find((card) => card.id === id)!;
const OPEN: [string, number][] = [['S5', -4], ['D3', 3], ['C13', -2], ['H8', 5]];

/** Giriş masasının ortası: açılan 4 kart ve üçlünün üstüne inen üçlü, yani kazık. */
export default function SceneCards() {
  return OPEN.map(([id, tilt], i) => (
    <span key={id} style={{ zIndex: id === 'D3' ? 1 : undefined }}>
      <CardFace card={find(id)} hidden plain style={drop(i, tilt)} />
      {id === 'D3' ? <CardFace card={find('S3')} className={own.slam} hidden plain style={drop(4, -13, -6, 24)} /> : null}
    </span>
  ));
}
