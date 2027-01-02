import { useEffect, useReducer, useRef, useState } from 'react';
import { MAX_PEOPLE, masaReducer, newMasa, readMasa } from '../../lib/masa';
import { trackEvent } from '../../utils/analytics';
import { useWakeLock } from '../tools/ui/hooks';
import { deviceId, newRoomCode, useRoom } from '../tools/ui/room';
import { rememberNames } from '../tools/ui/roster';
import { MASA_KEY } from '../tools/ui/saved';
import { readStored, writeStored } from '../tools/ui/storage';
import Entry from './Entry';
import Room from './Room';
import { useTalk } from './usePeople';

/** Masayı kuran telefon: kimin oturduğu, açık oyun ve defter burada yaşar. Aynı masa ertesi gün aynı kodla açılır. */
export default function MasaHost({ onJoin }) {
  const [me] = useState(() => `ev-${deviceId()}`);
  const [masa, dispatch] = useReducer(masaReducer, null, () => {
    const saved = readMasa(readStored(MASA_KEY, null));
    return saved?.people[0].id === me ? saved : null;
  });
  const sendRef = useRef(null);
  const { people, chat, voice, lockChat } = useTalk({ masa, me, enabled: Boolean(masa && masa.people.length > 1), sendRef });
  useWakeLock(Boolean(masa));
  useEffect(() => writeStored(MASA_KEY, masa), [masa]);

  const { status, online, send } = useRoom({
    kind: 'masa',
    code: masa?.code ?? null,
    id: me,
    onMessage: (msg) => {
      if (typeof msg.id !== 'string' || msg.id === me || chat.handle(msg) || voice.handle(msg)) return;
      const known = masa.people.some((p) => p.id === msg.id);
      if (msg.type === 'hello') {
        if (!known && masa.people.length >= MAX_PEOPLE) send({ type: 'full', to: msg.id });
        else dispatch({ type: 'join', id: msg.id, name: msg.name });
        if (known) send({ type: 'masa', masa });
      }
      if (!known) return;
      if (msg.type === 'wish') dispatch({ type: 'wish', id: msg.id, game: msg.game });
      if (msg.type === 'leave') dispatch({ type: 'leave', id: msg.id });
    },
  });
  useEffect(() => {
    sendRef.current = send;
  }, [send]);
  const crowd = online.length;
  useEffect(() => {
    if (status === 'open' && masa) send({ type: 'masa', masa });
  }, [masa, status, crowd, send]);

  if (!masa)
    return (
      <Entry
        onJoin={onJoin}
        onOpen={(name) => {
          rememberNames([name]);
          trackEvent('masa_kur', 'masa');
          dispatch({ type: 'open', masa: newMasa(me, name, newRoomCode()) });
        }}
      />
    );

  return (
    <Room
      masa={masa}
      host
      me={me}
      people={people}
      online={online}
      chat={chat}
      voice={voice}
      lockChat={lockChat}
      connected={status === 'open'}
      onPick={(game) => {
        if (game) trackEvent('masa_oyun', 'masa', game, masa.people.length);
        dispatch({ type: 'pick', game });
      }}
      onReport={(result) => dispatch({ type: 'result', at: Date.now(), ...result })}
      onKick={(id) => {
        send({ type: 'out', to: id });
        dispatch({ type: 'leave', id });
      }}
      onClear={() => dispatch({ type: 'clear' })}
      onLeave={() => {
        send({ type: 'out', to: 'all' });
        window.setTimeout(() => dispatch({ type: 'open', masa: null }), 150);
      }}
    />
  );
}
