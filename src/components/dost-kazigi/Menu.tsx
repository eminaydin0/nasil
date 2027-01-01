import { MAX_PLAYERS, MIN_PLAYERS, ROUND_OPTIONS } from '../../lib/dostKazigi/config';
import type { Order, Sitter } from '../../lib/seating';
import Lobby, { Choice } from './Lobby';
import SceneCards from './SceneCards';

const SIZES = Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => MIN_PLAYERS + i);
const options = (values: number[]) => values.map((value) => ({ value, label: String(value) }));

type Props = {
  size: number;
  rounds: number;
  people: number; // masadaki insan sayısı; oyuncu sayısı bunun altına inemez
  sitters: Sitter[];
  me: string;
  onOrder?: (order: Order) => void;
  onSize: (n: number) => void;
  onRounds: (n: number) => void;
  onStart: () => void;
  onFriends: () => void;
  onRules: () => void;
};

export default function Menu({ size, rounds, people, onSize, onRounds, ...lobby }: Props) {
  return (
    <Lobby
      {...lobby}
      title="Dost Kazığı"
      cards={<SceneCards />}
      slip={
        <>
          <Choice legend="Kaç kişi?" name="dk-size" value={size} options={options(SIZES.filter((n) => n >= people))} onChange={onSize} />
          <Choice legend="Kaç tur?" name="dk-rounds" value={rounds} options={options(ROUND_OPTIONS)} onChange={onRounds} />
        </>
      }
    />
  );
}
