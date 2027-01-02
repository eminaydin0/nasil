import { useEffect, useReducer, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { TIMING, moveMs, sizeOf } from '../../lib/batak/config';
import { chooseMove } from '../../lib/batak/bot';
import { createDeck } from '../../lib/batak/engine';
import { GUIDE_PATH, PLAY_PATH } from '../../lib/batak/guide';
import { lineup, restoreTable, tableFor, tableReducer, viewFor, type Table } from '../../lib/batak/table';
import { winnersOf } from '../../lib/masa.js';
import { shuffle } from '../../lib/shuffle.js';
import { trackEvent } from '../../utils/analytics.js';
import ChatDock from '../tools/ui/ChatDock.jsx';
import JoinByCode from '../tools/ui/JoinByCode.jsx';
import RoomInvite from '../tools/ui/RoomInvite.jsx';
import { ConfirmSheet, Sheet } from '../tools/ui/kit.jsx';
import { useWakeLock } from '../tools/ui/hooks.js';
import { atMasa, savedGame, storeKey, useMasa, useMasaSeats } from '../tools/ui/masa.js';
import { deviceId, newRoomCode, useRoom } from '../tools/ui/room.js';
import { loadRoster, rememberNames } from '../tools/ui/roster.js';
import { BATAK_KEY } from '../tools/ui/saved.js';
import { writeStored } from '../tools/ui/storage.js';
import { useChat } from '../tools/ui/useChat.js';
import { useVoice } from '../tools/ui/useVoice.js';
import { talkingSeats } from '../pisti/status';
import Shell from '../dost-kazigi/Shell';
import css from '../dost-kazigi/DostKazigi.module.css';
import GameTable from './Table';
import Menu from './Menu';
import Rules from './Rules';
import Status from './Status';

const MAX_PEOPLE = 4;

/** Masayı kuran cihaz: oyunun tek sahibi. Botlar burada oynar, telefondakiler hamlesini buraya yollar. */
export default function Host({ onJoin }: { onJoin: (code: string) => void }) {
  const masa = useMasa();
  const [hostId] = useState<string>(() => `ev-${deviceId()}`);
  const [table, dispatch] = useReducer(tableReducer, hostId, (id: string): Table => atMasa(restoreTable(savedGame(BATAK_KEY, masa), id), masa));
  const [sheet, setSheet] = useState<'rules' | 'friends' | 'quit' | null>(null);
  const { humans, game, room, seats, away, match, seq } = table;
  const remotes = humans.filter((h) => h.kind === 'remote');
  const seat = seats.indexOf(hostId);
  const view = game.phase !== 'menu' ? viewFor(table, seat) : null;
  const playing = ['bid', 'trump', 'bury', 'playing'].includes(game.phase);
  const close = () => setSheet(null);
  useWakeLock(playing);
  useMasaSeats(masa, remotes.map((h) => h.id), (id: string) => dispatch({ type: 'leave', id }));

  useEffect(() => writeStored(storeKey(BATAK_KEY, masa), table), [table, masa]);

  const people = Object.fromEntries(humans.map((h, i) => [h.id, { name: h.name || `Oyuncu ${i + 1}`, color: i }]));
  const sendRef = useRef<((message: unknown) => void) | null>(null);
  const chat = useChat({ me: hostId, people, enabled: Boolean(room) && remotes.length > 0, locked: false, send: (message: unknown) => sendRef.current?.(message) });
  const voice = useVoice({ game: 'batak', me: hostId, people, enabled: Boolean(room) && remotes.length > 0, send: (message: unknown) => sendRef.current?.(message) });

  const { status, online, send } = useRoom({
    kind: 'batak',
    code: room,
    id: hostId,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- odadan gelen veri; reducer doğrular
    onMessage: (msg: any) => {
      if (typeof msg.id !== 'string' || msg.id === hostId || chat.handle(msg) || voice.handle(msg)) return;
      const known = remotes.some((h) => h.id === msg.id);
      if (msg.type === 'hello') {
        if (!known && humans.length >= MAX_PEOPLE) send({ type: 'full', to: msg.id });
        dispatch({ type: 'seat', id: msg.id, name: msg.name });
        if (known) send({ type: 'state', to: msg.id, table: tableFor(table, msg.id) });
      }
      if (!known) return;
      if (msg.type === 'move') dispatch({ type: 'move', match: msg.match, seq: msg.seq, seat: seats.indexOf(msg.id), move: msg.move });
      if (msg.type === 'sit') dispatch({ type: 'sit', id: msg.id, seat: msg.seat });
      if (msg.type === 'leave') dispatch({ type: 'leave', id: msg.id });
    },
  });
  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  // Her telefona yalnız kendi elini içeren görünüm gider
  const crowd = online.length;
  useEffect(() => {
    if (status !== 'open') return;
    for (const h of table.humans) if (h.kind === 'remote') send({ type: 'state', to: h.id, table: tableFor(table, h.id) });
  }, [table, status, crowd, send]);

  // Sıra botta, masadan kalkanda ya da bağlantısı kopandaysa bot oynar
  const actor = playing ? seats[game.turn] : undefined;
  const actorName = playing ? game.players[game.turn].name : '';
  const auto = actor === null || (actor !== undefined && away.includes(actor));
  const remote = Boolean(actor) && actor !== hostId && !auto;
  const offline = remote && status === 'open' && !online.includes(actor);
  useEffect(() => {
    if (!auto && !offline) return undefined;
    const think = TIMING.botMin + Math.random() * (TIMING.botMax - TIMING.botMin);
    const timer = window.setTimeout(
      () => dispatch({ type: 'move', match: table.match, seq: table.seq, seat: table.game.turn, move: chooseMove(viewFor(table, table.game.turn), table.level) }),
      offline ? TIMING.offline : moveMs(table.last, table.game.mode) + think
    );
    return () => window.clearTimeout(timer);
  }, [auto, offline, table]);

  // Herkes pas dedi: duyuru okununca kartlar yeniden dağıtılır
  const passed = game.phase === 'passed';
  useEffect(() => {
    if (!passed) return undefined;
    const timer = window.setTimeout(() => dispatch({ type: 'deal', deck: shuffle(createDeck()) }), TIMING.passed);
    return () => window.clearTimeout(timer);
  }, [passed]);

  // Bağlı ama oynamayan oyuncu: masayı kuran isterse yerine bot geçer
  const waiting = remote ? `${match}-${seq}` : null;
  const [slow, setSlow] = useState<string | null>(null);
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = window.setTimeout(() => setSlow(waiting), TIMING.idle);
    return () => window.clearTimeout(timer);
  }, [waiting]);

  const over = game.phase === 'matchEnd';
  const counted = useRef(over ? match : 0);
  useEffect(() => {
    if (!over || counted.current === match) return;
    counted.current = match;
    masa?.report({ game: 'batak', key: `batak-${match}`, players: seats, winners: winnersOf(game.totals, seats) });
    trackEvent('batak_bitti', 'batak', remotes.length ? `online-${game.mode}` : `bot-${game.mode}`, game.players.length);
  }, [over, match, remotes.length, game, seats, masa]);

  const start = () => {
    if (humans[0].name.trim()) rememberNames([humans[0].name]);
    trackEvent('batak_basla', 'batak', remotes.length ? `online-${table.mode}` : `bot-${table.mode}`, sizeOf(table.mode));
    dispatch({ type: 'start', match: Date.now(), deck: shuffle(createDeck()), dealer: Math.floor(Math.random() * 4) });
  };
  const friends = () => {
    if (masa) {
      masa.open();
      return;
    }
    if (!room) {
      trackEvent('batak_oda', 'batak');
      dispatch({ type: 'room', room: newRoomCode() });
      if (!humans[0].name) dispatch({ type: 'name', id: hostId, name: loadRoster()[0] || '' });
    }
    setSheet('friends');
  };
  const waitingRoom = status === 'open' ? `${remotes.length} kişi katıldı` : 'Bağlanıyor…';
  const partner = view?.mode === 'esli' ? view.players[(seat + 2) % 4].name : null;

  return (
    <Shell title="Batak" guide={GUIDE_PATH} status={view ? <Status view={view} /> : undefined} onRules={view ? () => setSheet('rules') : undefined} onQuit={view ? () => setSheet('quit') : undefined}>
      {view ? (
        <GameTable
          key={`${match}-${game.deal}`}
          view={view}
          talking={talkingSeats(voice, seats)}
          onMove={(move) => dispatch({ type: 'move', match, seq, seat, move })}
          note={
            offline ? (
              <p>{actorName} bağlı değil, birazdan yerine bot oynayacak.</p>
            ) : waiting && slow === waiting ? (
              <button type="button" className={css.secondary} onClick={() => dispatch({ type: 'away', id: actor as string })}>
                {actorName} oynamıyor, yerine bot geçsin
              </button>
            ) : null
          }
          result={
            over ? (
              <>
                <button type="button" className={css.primary} onClick={start}>
                  Yeni maç
                </button>
                <button type="button" className={css.paperLink} onClick={() => dispatch({ type: 'lobby' })}>
                  Ayarları değiştir
                </button>
              </>
            ) : (
              <button type="button" className={css.primary} onClick={() => dispatch({ type: 'deal', deck: shuffle(createDeck()) })}>
                Yeni tur
              </button>
            )
          }
        />
      ) : (
        <Menu
          sitters={lineup(table)}
          me={hostId}
          onOrder={remotes.length ? (order) => dispatch({ type: 'order', order }) : undefined}
          mode={table.mode}
          rounds={table.rounds}
          level={table.level}
          people={humans.length}
          onMode={(mode) => dispatch({ type: 'mode', mode })}
          onRounds={(rounds) => dispatch({ type: 'rounds', rounds })}
          onLevel={(level) => dispatch({ type: 'level', level })}
          onStart={start}
          onFriends={friends}
          onRules={() => setSheet('rules')}
        />
      )}
      <ChatDock chat={chat} voice={voice} plain />
      {sheet === 'rules' ? <Rules onClose={close} /> : null}
      {sheet === 'friends' && room ? (
        <Sheet title="Arkadaşınla oyna" onClose={close}>
          <div className={css.friends}>
            <label>
              Adın
              <input className="tk-input" value={humans[0].name} maxLength={20} placeholder="Adını yaz" autoComplete="off" onChange={(event) => dispatch({ type: 'name', id: hostId, name: event.target.value })} />
            </label>
            <RoomInvite code={room} path={PLAY_PATH} game="Batak" />
            <p role="status">{waitingRoom}</p>
            {remotes.map((h) => (
              <p key={h.id} className={css.friend}>
                <span>
                  {h.name || 'Oyuncu'} {online.includes(h.id) ? '(bağlı)' : '(bağlı değil)'}
                </span>
                <button type="button" className={css.icon} onClick={() => dispatch({ type: 'leave', id: h.id })} aria-label={`${h.name} masadan çıksın`}>
                  <X size={18} aria-hidden />
                </button>
              </p>
            ))}
            {remotes.length ? (
              <button type="button" className={css.primary} onClick={close}>
                Tamam
              </button>
            ) : (
              <JoinByCode ownCode={room} onJoin={onJoin} />
            )}
          </div>
        </Sheet>
      ) : null}
      {sheet === 'quit' ? (
        <ConfirmSheet title="Masadan kalk" text={partner ? `Bu maç yarıda kalır ve puanlar silinir. ${partner} de ortaksız kalır.` : 'Bu maç yarıda kalır ve puanlar silinir.'} confirmText="Kalk" onClose={close} onConfirm={() => dispatch({ type: 'lobby' })} />
      ) : null}
    </Shell>
  );
}
