import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { cleanRoomCode } from './room';

/** Yapıştırılan davet bağlantısından kodu alır; elle yazılanı büyük harfe çevirip 5 haneye indirir. */
function readCode(text) {
  const linked = /[?&]oda=([a-z0-9]{5})/i.exec(text)?.[1];
  return (linked || text).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
}

/** Kodla katılma: 5 haneli oda kodu yazılır. ownCode bu telefonun kendi odasıysa uyarır. */
export default function JoinByCode({ ownCode, onJoin }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  return (
    <form
      className="tk-joincode"
      onSubmit={(event) => {
        event.preventDefault();
        const code = cleanRoomCode(value);
        if (!code) setError('Oda kodu 5 haneli olmalı.');
        else if (code === ownCode) setError('Bu senin odanın kodu. Arkadaşının kodunu yaz.');
        else onJoin(code);
      }}
    >
      <label htmlFor="tk-joincode">
        <strong>Kodun var mı?</strong>
        <small>Arkadaşının masasına katıl</small>
      </label>
      <div className="tk-joincode-row">
        <input
          id="tk-joincode"
          className="tk-input"
          value={value}
          placeholder="KODU YAZ"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          enterKeyHint="go"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'tk-joincode-error' : undefined}
          onChange={(event) => {
            setValue(readCode(event.target.value));
            setError('');
          }}
        />
        <button type="submit" className={`tk-btn${value.length === 5 ? ' tk-btn--main' : ''}`}>
          Katıl
          <ArrowRight size={17} aria-hidden />
        </button>
      </div>
      {error ? (
        <p id="tk-joincode-error" className="tk-note tk-note--bad" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
