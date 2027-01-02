import { useState } from 'react';
import { MASA_TEXT } from '../../lib/masa';
import JoinByCode from '../tools/ui/JoinByCode';
import { loadRoster } from '../tools/ui/roster';
import { readStored } from '../tools/ui/storage';
import room from '../dost-kazigi/DostKazigi.module.css';
import Notice from './Notice';
import { LAST_KEY } from './keys';
import css from './Masa.module.css';

/** İlk giriş: adını yaz, masan kurulsun. Daha önce oturduğun masa varsa oraya dönebilirsin. */
export default function Entry({ onOpen, onJoin }) {
  const [name, setName] = useState(() => loadRoster()[0] || '');
  const [last] = useState(() => readStored(LAST_KEY, null));
  return (
    <Notice title="Tek masa, bütün oyunlar" text={MASA_TEXT.intro}>
      <form
        className={css.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim()) onOpen(name.trim());
        }}
      >
        <label htmlFor="masa-ad">Adın</label>
        <input id="masa-ad" className="tk-input" value={name} maxLength={20} placeholder="Adını yaz" autoComplete="off" onChange={(event) => setName(event.target.value)} />
        <button type="submit" className={room.primary} disabled={!name.trim()}>
          Masayı kur
        </button>
      </form>
      {last?.code ? (
        <button type="button" className={room.secondary} onClick={() => onJoin(last.code)}>
          {last.owner ? `Son masana dön (${last.owner} kurmuştu)` : 'Son masana dön'}
        </button>
      ) : null}
      <JoinByCode onJoin={onJoin} />
      <ul className={css.points}>
        {MASA_TEXT.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </Notice>
  );
}
