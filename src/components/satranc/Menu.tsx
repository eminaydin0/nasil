import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { MODES, hasOdds, modeOf } from '../../lib/satranc/modes';
import { LEVELS } from '../../lib/satranc/table';
import type { Level, Mode, Odds, PieceSymbol, Side } from '../../lib/satranc/types';
import { Choice } from '../dost-kazigi/Lobby';
import paper from '../dost-kazigi/Lobby.module.css';
import room from '../dost-kazigi/DostKazigi.module.css';
import PieceIcon from './PieceIcon';
import { THEMES } from './three/themes';
import css from './Satranc.module.css';

const SIDES: { value: Side; label: string }[] = [
  { value: 'w', label: 'Beyaz' },
  { value: 'b', label: 'Siyah' },
  { value: 'sans', label: 'Kura' },
];
// Bu modda iki taraf aynı değildir: renk yerine ordu seçilir
const ARMIES: { value: Side; label: string }[] = [
  { value: 'w', label: 'Vezir' },
  { value: 'b', label: 'Ordu' },
  { value: 'sans', label: 'Kura' },
];
const ODDS: { value: Odds; label: string }[] = [
  { value: 'yok', label: 'Yok' },
  { value: 'kale', label: 'Kale' },
  { value: 'vezir', label: 'Vezir' },
];
const VIEWS = [
  { value: '3d', label: '3D' },
  { value: '2d', label: '2D' },
];
const SETS = Object.entries(THEMES).map(([value, t]) => ({ value, label: value === 'metal' ? 'Altın' : t.label }));

type Props = {
  mode: Mode;
  odds: Odds;
  onMode: (mode: Mode) => void;
  onOdds: (odds: Odds) => void;
  side: Side;
  level: Level;
  theme: string;
  flat: boolean;
  guest: string | null;
  onSide: (side: Side) => void;
  onLevel: (level: Level) => void;
  onTheme: (theme: string) => void;
  onFlat: (flat: boolean) => void;
  onStart: () => void;
  onFriends: () => void;
  onRules: () => void;
};

/** Mod kartları: her kart tahtadan bir parça. Seçilince arkadaki masada taşlar o dizilişe geçer. */
function Modes({ mode, theme, onMode }: { mode: Mode; theme: string; onMode: (mode: Mode) => void }) {
  return (
    <div className={css.modes}>
      <div className={`${css.modeRow} ${css[`flat_${theme}`] ?? ''}`} role="radiogroup" aria-label="Oyun modu">
        {MODES.map((m) => (
          <label key={m.id} className={css.mode}>
            <input type="radio" name="satranc-mode" checked={m.id === mode} autoFocus={m.id === mode} onChange={() => onMode(m.id)} />
            <span className={css.strip} aria-hidden>
              {[...m.icons].map((c, i) => (
                <i key={i}>
                  <PieceIcon type={c.toLowerCase() as PieceSymbol} color={c === c.toLowerCase() ? 'b' : 'w'} />
                </i>
              ))}
            </span>
            <b>{m.label}</b>
          </label>
        ))}
      </div>
      <p role="status">{modeOf(mode).note}</p>
    </div>
  );
}

/** Giriş: arkada dönen masa, önde ayar fişi. Takım değişince masadaki taşlar da değişir. */
export default function Menu({ mode, odds, onMode, onOdds, side, level, theme, flat, guest, onSide, onLevel, onTheme, onFlat, onStart, onFriends, onRules }: Props) {
  const [view, setView] = useState<'main' | 'modes' | 'back'>('main');
  const startLabel = guest ? `${guest} ile başla` : 'Masaya otur';
  if (view === 'modes')
    return (
      <>
        <h1 className={css.title}>Modlar</h1>
        <Modes mode={mode} theme={theme} onMode={onMode} />
        {guest ? null : (
          <div className={`${paper.slip} ${css.choices}`}>
            {hasOdds(mode) ? (
              <Choice legend="Bilgisayarın eksiği?" name="satranc-odds" value={odds} options={ODDS} onChange={onOdds} />
            ) : (
              <p className={paper.row}>Bu modda avans yok, denge dizilişte.</p>
            )}
          </div>
        )}
        <div className={`${paper.actions} ${css.modeActions}`}>
          <button type="button" className={room.primary} onClick={onStart}>
            {startLabel}
          </button>
          <button type="button" className={room.secondary} onClick={() => setView('back')}>
            Ayarlara dön
          </button>
        </div>
      </>
    );
  return (
    <>
      <h1 className={css.title}>Satranç</h1>
      <div className={`${paper.slip} ${css.choices}`}>
        <button type="button" className={`${paper.row} ${css.modeLink}`} onClick={() => setView('modes')} autoFocus={view === 'back'}>
          <span>Modlar</span>
          <b>
            {modeOf(mode).label}
            {!guest && hasOdds(mode) && odds !== 'yok' ? <small>{odds === 'kale' ? 'bilgisayar kalesiz' : 'bilgisayar vezirsiz'}</small> : null}
          </b>
          <ChevronRight size={20} aria-hidden />
        </button>
        {guest ? null : <Choice legend="Rakip nasıl oynasın?" name="satranc-level" value={level} options={LEVELS.map((l) => ({ value: l.id, label: l.label }))} onChange={onLevel} />}
        <Choice legend={mode === 'ordu' ? 'Hangisi senin?' : 'Rengin ne olsun?'} name="satranc-side" value={side} options={mode === 'ordu' ? ARMIES : SIDES} onChange={onSide} />
        <Choice legend="Görünüm?" name="satranc-view" value={flat ? '2d' : '3d'} options={VIEWS} onChange={(view) => onFlat(view === '2d')} />
        <Choice legend="Hangi takım?" name="satranc-theme" value={theme} options={SETS} onChange={onTheme} />
      </div>
      <div className={paper.actions}>
        <button type="button" className={room.primary} onClick={onStart}>
          {startLabel}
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
