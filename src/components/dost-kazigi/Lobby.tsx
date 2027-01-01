import { useId, type ReactNode } from 'react';
import JoinRoom from '../tools/ui/JoinRoom.jsx';
import TableScene, { type Seating } from './TableScene';
import css from './DostKazigi.module.css';
import own from './Lobby.module.css';

type Option<T> = { value: T; label: string; note?: string }; // note: seçeneğin altındaki açıklama; varsa seçenekler ikişerli dizilir
type ChoiceProps<T> = { legend: string; name: string; value: T; options: Option<T>[]; onChange: (value: T) => void };

/** Fişin bir satırı; seçilen, kalemle daire içine alınır. */
export function Choice<T extends string | number>({ legend, name, value, options, onChange }: ChoiceProps<T>) {
  const id = useId();
  return (
    <div className={`${own.row} ${options[0]?.note ? own.noted : ''}`} role="radiogroup" aria-labelledby={id}>
      <span id={id}>{legend}</span>
      <div>
        {options.map((option) => (
          <label key={option.value}>
            <input type="radio" name={name} checked={value === option.value} onChange={() => onChange(option.value)} />
            <span>
              {option.label}
              {option.note ? <small>{option.note}</small> : null}
            </span>
            <svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden>
              <path d="M62 5C34 1 5 11 4 31c-1 18 24 25 49 24 26-1 44-11 43-28C95 11 70 3 40 8" pathLength="1" />
            </svg>
          </label>
        ))}
      </div>
    </div>
  );
}

type Table = Seating & { title: string; cards: ReactNode };
type LobbyProps = Table & { slip: ReactNode; onStart: () => void; onFriends: () => void; onRules: () => void };

const Frame = ({ table, children }: { table: Table; children: ReactNode }) => (
  <div className={own.lobby}>
    <div className={own.inner}>
      <TableScene {...table} />
      <div className={own.panel}>{children}</div>
    </div>
  </div>
);

/** Masayı kuranın giriş ekranı: masa, ayar fişi, düğmeler. Bütün kart masaları kullanır. */
export default function Lobby({ slip, onStart, onFriends, onRules, ...table }: LobbyProps) {
  return (
    <Frame table={table}>
      <div className={own.slip}>{slip}</div>
      <div className={own.actions}>
        <button type="button" className={css.primary} onClick={onStart}>
          Masaya otur
        </button>
        <button type="button" className={css.secondary} onClick={onFriends}>
          Arkadaşlarınla oyna
        </button>
        <button type="button" className={css.secondary} onClick={onRules}>
          Nasıl oynanır?
        </button>
      </div>
    </Frame>
  );
}

/** Davetle gelen, adını yazmadan önce. */
export function Join({ title, cards, code, onJoin, onCancel }: { title: string; cards: ReactNode; code: string; onJoin: (name: string) => void; onCancel: () => void }) {
  return (
    <Frame table={{ title, cards, sitters: null, me: '' }}>
      <JoinRoom code={code} game={title} onJoin={onJoin} onCancel={onCancel} />
    </Frame>
  );
}

type WaitingProps = Table & { heading: string; detail: string; seated: boolean; onRules: () => void; onLeave: () => void };

/** Davetle gelen, masayı kuranın başlatmasını beklerken; isterse bir botun yerine geçer. */
export function Waiting({ heading, detail, seated, onRules, onLeave, ...table }: WaitingProps) {
  return (
    <Frame table={table}>
      <div className={`${own.slip} ${own.notice}`} role="status">
        <h2>{heading}</h2>
        {detail ? <p>{detail}</p> : null}
      </div>
      <div className={`${own.actions} ${own.pair}`}>
        <button type="button" className={css.secondary} onClick={onLeave}>
          {seated ? 'Masadan kalk' : 'Geri dön'}
        </button>
        <button type="button" className={css.secondary} onClick={onRules}>
          Nasıl oynanır?
        </button>
      </div>
    </Frame>
  );
}
