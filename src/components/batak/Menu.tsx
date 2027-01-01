import { LEVELS, MODES, ROUNDS, sizeOf } from '../../lib/batak/config';
import type { Level, Mode } from '../../lib/batak/types';
import type { Order, Sitter } from '../../lib/seating';
import Lobby, { Choice } from '../dost-kazigi/Lobby';
import SceneCards from './SceneCards';

type Props = {
  mode: Mode;
  rounds: number;
  level: Level;
  people: number; // masadaki insan sayısı; dört kişiyle gömmeli oynanmaz
  sitters: Sitter[];
  me: string;
  onOrder?: (order: Order) => void;
  onMode: (mode: Mode) => void;
  onRounds: (rounds: number) => void;
  onLevel: (level: Level) => void;
  onStart: () => void;
  onFriends: () => void;
  onRules: () => void;
};

export default function Menu({ mode, rounds, level, people, onMode, onRounds, onLevel, ...lobby }: Props) {
  return (
    <Lobby
      {...lobby}
      title="Batak"
      paired={mode === 'esli'}
      cards={<SceneCards />}
      slip={
        <>
          <Choice legend="Hangi batak?" name="batak-mode" value={mode} options={MODES.filter((m) => sizeOf(m.id) >= people).map(({ id, label, note }) => ({ value: id, label, note }))} onChange={onMode} />
          <Choice legend="Kaç tur?" name="batak-rounds" value={rounds} options={ROUNDS.map((n) => ({ value: n, label: String(n) }))} onChange={onRounds} />
          {people < sizeOf(mode) ? <Choice legend="Botlar nasıl oynasın?" name="batak-level" value={level} options={LEVELS.map((l) => ({ value: l.id, label: l.label }))} onChange={onLevel} /> : null}
        </>
      }
    />
  );
}
