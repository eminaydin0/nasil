import { useEffect, useRef, useState } from 'react';
import { readMasa } from '../../lib/masa';
import { trackEvent } from '../../utils/analytics';
import { useWakeLock } from '../tools/ui/hooks';
import { deviceId, useRoom } from '../tools/ui/room';
import { readStored, writeStored } from '../tools/ui/storage';
import JoinRoom from '../tools/ui/JoinRoom';
import Notice from './Notice';
import Room from './Room';
import { LAST_KEY, SEAT_KEY } from './keys';
import { useTalk } from './usePeople';

/** Bağlantıyla gelen: adını yazar, oturur. Oyun açılınca ekranı kendiliğinden oraya geçer. */
export default function MasaGuest({ code, onLeave }) {
  const [me] = useState(deviceId);
  const [name, setName] = useState(() => {
    const seat = readStored(SEAT_KEY, null);
    return seat?.code === code ? seat.name : '';
  });
  const [masa, setMasa] = useState(null);
  const [end, setEnd] = useState(''); // full | out
  const seated = Boolean(masa?.people.some((p) => p.id === me));
  const sendRef = useRef(null);
  const { people, chat, voice, lockChat } = useTalk({ masa, me, enabled: seated, sendRef });
  const { status, online, send } = useRoom({
    kind: 'masa',
    code: name && end !== 'out' ? code : null,
    id: me,
    onMessage: (msg) => {
      if (chat.handle(msg) || voice.handle(msg)) return;
      if (msg.type === 'masa') {
        const next = readMasa(msg.masa);
        if (next?.code !== code) return;
        setMasa(next);
        if (next.people.some((p) => p.id === me)) setEnd('');
      }
      if (msg.type === 'full' && msg.to === me) setEnd('full');
      if (msg.type === 'out' && (msg.to === me || msg.to === 'all')) {
        writeStored(SEAT_KEY, null);
        setMasa(null);
        setEnd('out');
      }
    },
  });
  useWakeLock(seated);
  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  const owner = masa?.people[0].name;
  useEffect(() => {
    if (seated) writeStored(LAST_KEY, { code, owner });
  }, [seated, code, owner]);

  // Oturana kadar kendini tanıtır; telefon uyanınca durumu yeniden ister
  useEffect(() => {
    if (!name || status !== 'open') return undefined;
    const hello = () => document.visibilityState === 'visible' && send({ type: 'hello', id: me, name });
    document.addEventListener('visibilitychange', hello);
    hello();
    const timer = seated ? 0 : window.setInterval(hello, 2500);
    return () => {
      document.removeEventListener('visibilitychange', hello);
      window.clearInterval(timer);
    };
  }, [name, status, seated, send, me]);

  const leave = () => {
    send({ type: 'leave', id: me });
    writeStored(SEAT_KEY, null);
    window.setTimeout(onLeave, 150);
  };
  const hostOnline = online.some((key) => key.startsWith('ev-'));

  if (!name)
    return (
      <Notice title="Masaya davetlisin">
        <JoinRoom
          code={code}
          onCancel={onLeave}
          onJoin={(value) => {
            trackEvent('masa_katil', 'masa');
            writeStored(SEAT_KEY, { code, name: value });
            setName(value);
          }}
        />
      </Notice>
    );
  if (!seated) {
    const title = end === 'out' ? 'Masadan kalktın' : end === 'full' ? 'Masa dolu' : status === 'open' && !hostOnline ? 'Masayı kuran henüz gelmedi' : 'Masaya oturuyorsun…';
    const text = end === 'out' ? 'Masa kapandı ya da masayı kuran seni kaldırdı.' : end === 'full' ? 'Biri kalkarsa kendiliğinden oturursun.' : `Masa ${code}. Masayı kuranın ekranında sayfa açık olmalı; açılınca kendiliğinden oturursun.`;
    return <Notice title={title} text={text} onBack={leave} />;
  }
  return (
    <Room
      masa={masa}
      me={me}
      people={people}
      online={online}
      chat={chat}
      voice={voice}
      lockChat={lockChat}
      connected={status === 'open'}
      onPick={(game) => send({ type: 'wish', id: me, game })}
      onLeave={leave}
    />
  );
}
