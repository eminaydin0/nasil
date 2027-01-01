import { LEVELS } from '../../lib/satranc/table';
import type { Level, Side } from '../../lib/satranc/types';
import { Choice } from '../dost-kazigi/Lobby';
import paper from '../dost-kazigi/Lobby.module.css';
import room from '../dost-kazigi/DostKazigi.module.css';
import { THEMES } from './three/themes';
import css from './Satranc.module.css';

const SIDES: { value: Side; label: string }[] = [
  { value: 'w', label: 'Beyaz' },
  { value: 'b', label: 'Siyah' },
  { value: 'sans', label: 'Kura' },
];
const SETS = Object.entries(THEMES).map(([value, t]) => ({ value, label: value === 'metal' ? 'Altın' : t.label }));

type Props = {
  side: Side;
  level: Level;
  theme: string;
  guest: string | null;
  onSide: (side: Side) => void;
  onLevel: (level: Level) => void;
  onTheme: (theme: string) => void;
  onStart: () => void;
  onFriends: () => void;
  onRules: () => void;
};

/** Giriş: arkada dönen masa, önde ayar fişi. Takım değişince masadaki taşlar da değişir. */
export default function Menu({ side, level, theme, guest, onSide, onLevel, onTheme, onStart, onFriends, onRules }: Props) {
  return (
    <>
      <h1 className={css.title}>Satranç</h1>
      <div className={paper.slip}>
        {guest ? null : <Choice legend="Rakip nasıl oynasın?" name="satranc-level" value={level} options={LEVELS.map((l) => ({ value: l.id, label: l.label }))} onChange={onLevel} />}
        <Choice legend="Rengin ne olsun?" name="satranc-side" value={side} options={SIDES} onChange={onSide} />
        <Choice legend="Hangi takım?" name="satranc-theme" value={theme} options={SETS} onChange={onTheme} />
      </div>
      <div className={paper.actions}>
        <button type="button" className={room.primary} onClick={onStart}>
          {guest ? `${guest} ile başla` : 'Masaya otur'}
        </button>
        <button type="button" className={room.secondary} onClick={onFriends}>
          {guest ? 'Oda ve davet' : 'Arkadaşınla oyna'}
        </button>
        <button type="button" className={room.secondary} onClick={onRules}>
          Nasıl oynanır?
        </button>
      </div>
    </>
  );
}
