import { LEVELS, SIZES, TARGETS } from '../../lib/pisti/config';
import type { Level } from '../../lib/pisti/types';
import type { Order, Sitter } from '../../lib/seating';
import Lobby, { Choice } from '../dost-kazigi/Lobby';
import SceneCards from './SceneCards';

const numbers = (values: number[]) => values.map((value) => ({ value, label: String(value) }));

type Props = {
  size: number;
  pairs: boolean;
  target: number;
  level: Level;
  people: number; // masadaki insan sayısı; masa bundan küçük olamaz
  bots: boolean; // boş koltuk var mı: yoksa rakip seviyesi sorulmaz
  sitters: Sitter[];
  me: string;
  onOrder?: (order: Order) => void;
  onPairs: (pairs: boolean) => void;
  onSize: (n: number) => void;
  onTarget: (n: number) => void;
  onLevel: (level: Level) => void;
  onStart: () => void;
  onFriends: () => void;
  onRules: () => void;
};

export default function Menu({ size, pairs, target, level, people, bots, onPairs, onSize, onTarget, onLevel, ...lobby }: Props) {
  return (
    <Lobby
      {...lobby}
      title="Pişti"
      paired={pairs}
      cards={<SceneCards />}
      slip={
        <>
          <Choice legend="Nasıl?" name="pisti-mode" value={pairs ? 'esli' : 'tekli'} options={[{ value: 'tekli', label: 'Tekli' }, { value: 'esli', label: 'Eşli, 4 kişi' }]} onChange={(mode) => onPairs(mode === 'esli')} />
          {pairs ? null : <Choice legend="Kaç kişi?" name="pisti-size" value={size} options={numbers(SIZES.filter((n) => n >= people))} onChange={onSize} />}
          <Choice legend="Kaç puana kadar?" name="pisti-target" value={target} options={numbers(TARGETS)} onChange={onTarget} />
          {bots ? <Choice legend="Botlar nasıl oynasın?" name="pisti-level" value={level} options={LEVELS.map((l) => ({ value: l.id, label: l.label }))} onChange={onLevel} /> : null}
        </>
      }
    />
  );
}
