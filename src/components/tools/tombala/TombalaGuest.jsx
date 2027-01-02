import { useEffect, useState } from 'react';
import { playerName, sanitizeTable } from '../../../lib/tombalaGame';
import { useWakeLock } from '../ui/hooks';
import { useMasa } from '../ui/masa';
import { deviceId, useRoom } from '../ui/room';
import { tint } from '../ui/tint';
import { readStored, writeStored } from '../ui/storage';
import { unlockAudio } from '../party/useCountdown';
import JoinRoom from '../ui/JoinRoom';
import TombalaTable from './TombalaTable';

const SEAT_KEY = 'kuraline_tombala_koltuk_v1';

/** Odaya telefondan katılan oyuncu. Oyunun sahibi masayı kuran telefondur. */
export default function TombalaGuest({ code, onLeave }) {
  const masa = useMasa();
  const [id] = useState(deviceId);
  const [name, setName] = useState(() => {
    if (masa) return masa.name;
    const seat = readStored(SEAT_KEY, null);
    return seat?.code === code ? seat.name : '';
  });
  const [table, setTable] = useState(null);
  const { status, online, send } = useRoom({
    kind: 'tombala',
    code: name ? code : null,
    id,
    onMessage: (msg) => {
      if (msg.type === 'state') setTable(sanitizeTable(msg.table, ''));
    },
  });
  useWakeLock(Boolean(name));

  const me = table?.players.find((p) => p.id === id);
  const hostOnline = masa ? masa.hostOnline : online.some((key) => key.startsWith('ev-'));

  // Masaya oturana kadar kendini tanıtır; telefon uyanınca durumu yeniden ister
  useEffect(() => {
    if (!name || status !== 'open') return undefined;
    const hello = () => document.visibilityState === 'visible' && send({ type: 'hello', id, name });
    document.addEventListener('visibilitychange', hello);
    let timer = 0;
    if (!me) {
      hello();
      timer = window.setInterval(hello, 2500);
    }
    return () => {
      document.removeEventListener('visibilitychange', hello);
      window.clearInterval(timer);
    };
  }, [name, status, me, send, id]);

  const join = (value) => {
    unlockAudio();
    writeStored(SEAT_KEY, { code, name: value });
    setName(value);
  };
  const leave = () => {
    send({ type: 'leave', id });
    writeStored(SEAT_KEY, null);
    window.setTimeout(onLeave, 150);
  };

  if (!name) return <JoinRoom code={code} game="Tombala" onJoin={join} onCancel={onLeave} />;

  if (!me) {
    return (
      <div className="tk-narrow tk-stack tk-note--center" role="status">
        <p className="tk-title">{status === 'open' && !hostOnline && !masa ? 'Masayı kuran henüz bağlı değil' : 'Masaya oturuyorsun…'}</p>
        {masa ? null : <p className="tk-note">Oda {code}. Masayı kuran telefonda tombala sayfası açık olmalı.</p>}
        <button type="button" className="tk-btn tk-btn--quiet" onClick={leave}>
          Vazgeç
        </button>
      </div>
    );
  }

  const lost = status !== 'open' ? 'Bağlantı koptu, yeniden bağlanıyor…' : !hostOnline ? 'Masayı kuranın ekranı kapandı. Açınca oyun sürer.' : '';

  if (table.phase === 'lobby') {
    return (
      <div className="tk-narrow tk-stack">
        <p className="tk-title">Masadasın. Kartlar dağıtılınca oyun başlar.</p>
        {lost ? <p className="tk-note tk-note--bad">{lost}</p> : null}
        <ul className="tk-players">
          {table.players.map((player, i) => (
            <li key={player.id} style={tint(i)}>
              <span className="tk-dot" aria-hidden />
              <span>
                {playerName(player, i)} {player.id === id ? <small>· sen</small> : null}
              </span>
            </li>
          ))}
        </ul>
        {masa ? null : (<button type="button" className="tk-btn tk-btn--quiet" onClick={leave}>
          Masadan kalk
        </button>)}
      </div>
    );
  }

  return (
    <>
      <TombalaTable
        table={table}
        mine={[id]}
        online={online}
        voiceDefault={false}
        onClaim={() => send({ type: 'claim', id })}
        onRedeal={() => send({ type: 'redeal', id })}
      >
        {lost ? <p className="tk-note tk-note--bad tk-note--center">{lost}</p> : null}
        {!me.cards.length ? <p className="tk-title tk-note--center">Bu oyun başlamış. Sonraki oyunda kartın gelir.</p> : null}
        {table.phase === 'over' ? <p className="tk-note tk-note--center">Yeni oyunu masayı kuran başlatır.</p> : null}
      </TombalaTable>
      <div className="tk-row tk-row--center" style={{ marginTop: '1rem' }}>
        {masa ? null : (<button type="button" className="tk-btn tk-btn--quiet" onClick={leave}>
          Masadan kalk
        </button>)}
      </div>
    </>
  );
}
