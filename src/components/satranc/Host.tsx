import { useEffect, useReducer, useRef, useState } from 'react';
import { Flag, Handshake, X } from 'lucide-react';
import { GUIDE_PATH, PLAY_PATH } from '../../lib/satranc/guide';
import { hasOdds } from '../../lib/satranc/modes';
import { LEVELS, isBotTurn, other, replay, restoreTable, tableReducer } from '../../lib/satranc/table';
import type { Table } from '../../lib/satranc/types';
import { trackEvent } from '../../utils/analytics.js';
import Shell from '../dost-kazigi/Shell';
import room from '../dost-kazigi/DostKazigi.module.css';
import ChatDock from '../tools/ui/ChatDock.jsx';
import JoinByCode from '../tools/ui/JoinByCode.jsx';
import RoomInvite from '../tools/ui/RoomInvite.jsx';
import { useWakeLock } from '../tools/ui/hooks.js';
import { ConfirmSheet, Sheet } from '../tools/ui/kit.jsx';
import { atMasa, savedGame, storeKey, useMasa, useMasaSeats } from '../tools/ui/masa.js';
import { deviceId, newRoomCode, useRoom } from '../tools/ui/room.js';
import { loadRoster, rememberNames } from '../tools/ui/roster.js';
import { SATRANC_KEY } from '../tools/ui/saved.js';
import { writeStored } from '../tools/ui/storage.js';
import { useChat } from '../tools/ui/useChat.js';
import { useVoice } from '../tools/ui/useVoice.js';
import Menu from './Menu';
import Rules from './Rules';
import Stage from './Stage';
import { usePrefs } from './usePrefs';
import { useBrain } from './useBrain';

const THINK = 650; // bilgisayar en az bu kadar bekler: hamleni görmeden cevap gelmesin
const SLOW = 60_000; // misafir bu kadar oynamazsa yerine bilgisayar önerilir

/** Masayı kuran cihaz: oyunun tek sahibi. Bilgisayar burada düşünür, misafir hamlesini buraya yollar. */
export default function Host({ onJoin }: { onJoin: (code: string) => void }) {
  const masa = useMasa();
  const [hostId] = useState<string>(() => `ev-${deviceId()}`);
  const [table, dispatch] = useReducer(tableReducer, hostId, (id: string): Table => atMasa(restoreTable(savedGame(SATRANC_KEY, masa), id), masa));
  const [sheet, setSheet] = useState<'rules' | 'friends' | 'quit' | 'resign' | null>(null);
  const [prefs, setPrefs] = usePrefs();
  const ask = useBrain();
  const { guest, host, match, moves, fen, phase, hostColor: me } = table;
  const ply = moves.length;
  const live = phase !== 'menu';
  const online = Boolean(guest) && !table.away;
  const close = () => setSheet(null);
  useWakeLock(phase === 'playing');
  useMasaSeats(masa, guest ? [guest.id] : [], (id: string) => dispatch({ type: 'leave', id }));
  useEffect(() => writeStored(storeKey(SATRANC_KEY, masa), table), [table, masa]);

  const people = Object.fromEntries([[hostId, { name: host.name || 'Masayı kuran', color: 0 }], ...(guest ? [[guest.id, { name: guest.name, color: 1 }]] : [])]);
  const sendRef = useRef<((message: unknown) => void) | null>(null);
  const talk = { me: hostId, people, enabled: Boolean(table.room && guest), send: (message: unknown) => sendRef.current?.(message) };
  const chat = useChat({ ...talk, locked: false });
  const voice = useVoice({ ...talk, game: 'satranc' });
  const { status, online: present, send } = useRoom({
    kind: 'satranc',
    code: table.room,
    id: hostId,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- odadan gelen veri; reducer doğrular
    onMessage: (msg: any) => {
      if (typeof msg.id !== 'string' || msg.id === hostId || chat.handle(msg) || voice.handle(msg)) return;
      const known = guest?.id === msg.id;
      if (msg.type === 'hello') {
        if (guest && !known) send({ type: 'full', to: msg.id });
        else dispatch({ type: 'seat', id: msg.id, name: msg.name });
        if (known) send({ type: 'state', to: msg.id, table });
      }
      if (!known) return;
      const color = table.away ? null : other(me);
      if (msg.type === 'move') dispatch({ type: 'move', match: msg.match, ply: msg.ply, color, uci: msg.uci });
      if (msg.type === 'resign') dispatch({ type: 'resign', match: msg.match, color });
      if (msg.type === 'draw') dispatch({ type: 'draw', match: msg.match, ply: msg.ply, color });
      if (msg.type === 'leave') dispatch({ type: 'leave', id: msg.id });
    },
  });
  useEffect(() => {
    sendRef.current = send;
  }, [send]);
  const crowd = present.length;
  useEffect(() => {
    if (status === 'open' && table.guest) send({ type: 'state', to: table.guest.id, table });
  }, [table, status, crowd, send]);

  const botTurn = isBotTurn(table);
  useEffect(() => {
    if (!botTurn) return undefined;
    let timer = 0;
    const since = Date.now();
    ask({ moves, fen, level: table.level }, (uci) => {
      timer = window.setTimeout(() => uci && dispatch({ type: 'move', match, ply, color: other(me), uci }), Math.max(0, THINK - (Date.now() - since)));
    });
    return () => {
      window.clearTimeout(timer);
      ask({ moves: [], level: 'acemi' }, () => {}); // bekleyen cevabı düşürür
    };
  }, [botTurn, ask, moves, fen, match, ply, me, table.level]);

  const spot = `${match}-${ply}`;
  const [tip, setTip] = useState<{ spot: string; uci: string } | null>(null);
  const askHint = () => {
    trackEvent('satranc_ipucu', 'satranc');
    ask({ moves, fen, hint: true }, (uci) => uci && setTip({ spot, uci }));
  };

  const waiting = online && phase === 'playing' && replay(moves, fen).turn() !== me;
  const gone = waiting && status === 'open' && !present.includes(guest?.id);
  const [slow, setSlow] = useState('');
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = window.setTimeout(() => setSlow(spot), gone ? 8000 : SLOW);
    return () => window.clearTimeout(timer);
  }, [waiting, gone, spot]);

  const counted = useRef(phase === 'over' ? match : 0);
  useEffect(() => {
    if (phase !== 'over' || counted.current === match) return;
    counted.current = match;
    const winner = table.result?.winner;
    if (table.guest && !table.away) masa?.report({ game: 'satranc', key: `satranc-${match}`, players: [hostId, table.guest.id], winners: winner ? [winner === table.hostColor ? hostId : table.guest.id] : [] });
    trackEvent('satranc_bitti', 'satranc', `${table.guest ? 'online' : table.level}-${table.result?.reason}`, ply);
  }, [phase, match, table.guest, table.away, table.hostColor, table.level, table.result, ply, masa, hostId]);

  const start = (swap = false) => {
    if (host.name.trim()) rememberNames([host.name]);
    trackEvent('satranc_basla', 'satranc', guest ? 'online' : table.level);
    trackEvent('satranc_mod', 'satranc', !guest && hasOdds(table.mode) && table.odds !== 'yok' ? `${table.mode}-avans-${table.odds}` : table.mode);
    dispatch({ type: 'start', match: Date.now(), swap, color: table.side === 'sans' ? (Math.random() < 0.5 ? 'w' : 'b') : table.side });
  };
  const friends = () => {
    if (masa) {
      masa.open();
      return;
    }
    if (!table.room) {
      trackEvent('satranc_oda', 'satranc');
      dispatch({ type: 'room', room: newRoomCode() });
      if (!host.name) dispatch({ type: 'name', name: loadRoster()[0] || '' });
    }
    setSheet('friends');
  };

  // Ortak masada sırasını bekleyen ilk kişi
  const next = masa ? Object.keys(masa.people).find((id) => id !== hostId && id !== guest?.id) : undefined;
  const foe = online && guest ? guest.name : 'Bilgisayar';
  const level = LEVELS.find((l) => l.id === table.level)?.label;
  const foeDraw = table.draw === other(me);
  return (
    <Shell title="Satranç" guide={GUIDE_PATH} status={live ? `Hamle ${Math.floor(ply / 2) + 1}` : undefined} onRules={live ? () => setSheet('rules') : undefined} onQuit={live ? () => (phase === 'over' ? dispatch({ type: 'lobby' }) : setSheet('quit')) : undefined}>
      <Stage
        table={table}
        me={live ? me : table.side === 'b' ? 'b' : 'w'}
        foe={foe}
        foeNote={online ? (gone ? 'bağlı değil' : undefined) : level}
        myName={host.name || 'Sen'}
        prefs={prefs}
        setPrefs={setPrefs}
        live={live}
        thinking={botTurn}
        online={online}
        hint={tip?.spot === spot ? tip.uci : null}
        onHint={askHint}
        onUndo={() => dispatch({ type: 'undo' })}
        onMove={(uci) => dispatch({ type: 'move', match, ply, color: me, uci })}
        menu={
          <Menu
            mode={table.mode}
            odds={table.odds}
            onMode={(mode) => dispatch({ type: 'mode', mode })}
            onOdds={(odds) => dispatch({ type: 'odds', odds })}
            side={table.side}
            level={table.level}
            theme={prefs.theme}
            guest={guest?.name ?? null}
            onSide={(side) => dispatch({ type: 'side', side })}
            onLevel={(next) => dispatch({ type: 'level', level: next })}
            flat={prefs.flat}
            onTheme={(theme) => setPrefs({ theme })}
            onFlat={(flat) => setPrefs({ flat })}
            onStart={() => start()}
            onFriends={friends}
            onRules={() => setSheet('rules')}
          />
        }
        actions={
          <>
            <button type="button" onClick={() => dispatch({ type: 'draw', match, ply, color: me })} disabled={table.draw === me || phase !== 'playing'}>
              <Handshake size={20} aria-hidden />
              {foeDraw ? 'Kabul et' : table.draw === me ? 'Soruldu' : 'Berabere'}
            </button>
            <button type="button" onClick={() => setSheet('resign')}>
              <Flag size={20} aria-hidden />
              Bırak
            </button>
          </>
        }
        note={
          waiting && slow === spot ? (
            <button type="button" className={room.secondary} onClick={() => dispatch({ type: 'away' })}>
              {guest?.name} {gone ? 'bağlı değil' : 'oynamıyor'}, yerine bilgisayar geçsin
            </button>
          ) : foeDraw ? (
            <p>{foe} beraberlik teklif etti. Hamle yaparsan teklif düşer.</p>
          ) : table.away && guest ? (
            <p>{guest.name} masada bekliyor. Bu oyun bitince birlikte başlarsınız.</p>
          ) : null
        }
        result={
          <>
            <button type="button" className={room.primary} onClick={() => start(Boolean(guest) || table.side !== 'sans')}>
              {guest ? `${guest.name} ile rövanş` : 'Rövanş, taraflar değişsin'}
            </button>
            {guest && next ? (
              <button
                type="button"
                className={room.secondary}
                onClick={() => {
                  dispatch({ type: 'lobby' });
                  dispatch({ type: 'leave', id: guest.id });
                  dispatch({ type: 'seat', id: next, name: masa.people[next].name });
                }}
              >
                Sıra {masa.people[next].name} oyuncusunda, o otursun
              </button>
            ) : null}
            <button type="button" className={room.secondary} onClick={() => dispatch({ type: 'lobby' })}>
              Ayarları değiştir
            </button>
          </>
        }
      />
      <ChatDock chat={chat} voice={voice} plain />
      {sheet === 'rules' ? <Rules onClose={close} /> : null}
      {sheet === 'friends' && table.room ? (
        <Sheet title="Arkadaşınla oyna" onClose={close}>
          <div className={room.friends}>
            <label>
              Adın
              <input className="tk-input" value={host.name} maxLength={20} placeholder="Adını yaz" autoComplete="off" onChange={(event) => dispatch({ type: 'name', name: event.target.value })} />
            </label>
            <RoomInvite code={table.room} path={PLAY_PATH} game="Satranç" />
            {guest ? (
              <>
                <p className={room.friend}>
                  <span>
                    {guest.name} {present.includes(guest.id) ? 'masada' : '(bağlı değil)'}
                  </span>
                  <button type="button" className={room.icon} onClick={() => dispatch({ type: 'leave', id: guest.id })} aria-label={`${guest.name} masadan çıksın`}>
                    <X size={18} aria-hidden />
                  </button>
                </p>
                <button
                  type="button"
                  className={room.primary}
                  onClick={() => {
                    close();
                    start();
                  }}
                >
                  {guest.name} ile başla
                </button>
              </>
            ) : (
              <>
                <p role="status">{status === 'open' ? 'Arkadaşın bekleniyor' : 'Bağlanıyor…'}</p>
                <JoinByCode ownCode={table.room} onJoin={onJoin} />
              </>
            )}
          </div>
        </Sheet>
      ) : null}
      {sheet === 'quit' ? <ConfirmSheet title="Masadan kalk" text="Bu oyun yarıda kalır ve silinir." confirmText="Kalk" onClose={close} onConfirm={() => dispatch({ type: 'lobby' })} /> : null}
      {sheet === 'resign' ? <ConfirmSheet title="Oyunu bırak" text={`Bırakırsan ${foe} kazanır.`} confirmText="Bırak" onClose={close} onConfirm={() => dispatch({ type: 'resign', match, color: me })} /> : null}
    </Shell>
  );
}
