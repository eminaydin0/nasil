import { useState } from 'react';
import { loadRoster, rememberNames } from './roster';

/** Davet bağlantısıyla gelen oyuncu: yalnızca adını yazar. */
export default function JoinRoom({ code, game, onJoin, onCancel }) {
  const [name, setName] = useState(() => loadRoster()[0] || '');
  return (
    <form
      className="tk-narrow tk-stack tk-stack--lg"
      style={{ maxWidth: '24rem' }}
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) return;
        rememberNames([name]);
        onJoin(name.trim());
      }}
    >
      <div className="tk-room">
        <p className="tk-title">{game ? `${game} odası` : 'Masa kodu'}</p>
        <div className="tk-room-code">
          {code.split('').map((char, i) => (
            <span key={i} className="tk-tile">
              {char}
            </span>
          ))}
        </div>
      </div>
      <div>
        <label className="tk-label" htmlFor="tk-join-name">
          Adın
        </label>
        <input id="tk-join-name" className="tk-input" value={name} maxLength={20} onChange={(event) => setName(event.target.value)} placeholder="Adını yaz" autoComplete="off" />
      </div>
      <button type="submit" className="tk-btn tk-btn--main tk-btn--big" disabled={!name.trim()}>
        {game ? 'Oyuna katıl' : 'Masaya otur'}
      </button>
      <button type="button" className="tk-btn tk-btn--quiet" onClick={onCancel}>
        {game ? 'Kendi oyunumu kurayım' : 'Kendi masamı kurayım'}
      </button>
    </form>
  );
}
