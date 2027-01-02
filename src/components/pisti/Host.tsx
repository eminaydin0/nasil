import { useEffect, useReducer, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { CENTER_SIZE, HAND_SIZE, TIMING, dealMs, landingMs, moveMs } from '../../lib/pisti/config';
import { chooseCard } from '../../lib/pisti/bot';
import { createDeck, isPaired, teamOf } from '../../lib/pisti/engine';
import { GUIDE_PATH, PLAY_PATH } from '../../lib/pisti/guide';
import { lineup, restoreTable, tableFor, tableReducer, viewFor, type Table } from '../../lib/pisti/table';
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
import { PISTI_KEY } from '../tools/ui/saved.js';
import { writeStored } from '../tools/ui/storage.js';
import { useChat } from '../tools/ui/useChat.js';
import { useVoice } from '../tools/ui/useVoice.js';
import Shell from '../dost-kazigi/Shell';
import css from '../dost-kazigi/DostKazigi.module.css';
import GameTable from './Table';
import Menu from './Menu';
import Rules from './Rules';
import { statusText, talkingSeats } from './status';

const MAX_PEOPLE = 4;

/** Bot düşünmeye, masadaki kartlar yerine oturunca başlar. */
function settleMs({ last, game }: Table) {
  const count = game.players.length;
  return last ? moveMs(last) + landingMs(last, count) : dealMs(CENTER_SIZE + HAND_SIZE * count);
}

/** Masayı kuran cihaz: oyunun tek sahibi. Botlar burada oynar, telefondakiler hamlesini buraya yollar. */
export default function Host({ onJoin }: { onJoin: (code: string) => void }) {
  const masa = useMasa();
  const [hostId] = useState<string>(() => `ev-${deviceId()}`);
  const [table, dispatch] = useReducer(tableReducer, hostId, (id: string): Table => atMasa(restoreTable(savedGame(PISTI_KEY, masa), id), masa));
  const [sheet, setSheet] = useState<'rules' | 'friends' | 'quit' | null>(null);
  const { humans, game, room, seats, away, match, seq } = table;
  const remotes = humans.filter((h) => h.kind === 'remote');
  const seat = seats.indexOf(hostId);
  const view = game.phase !== 'menu' ? viewFor(table, seat) : null;
  const playing = game.phase === 'playing';
  const close = () => setSheet(null);
  useWakeLock(playing);
  useMasaSeats(masa, remotes.map((h) => h.id), (id: string) => dispatch({ type: 'leave', id }));

  useEffect(() => writeStored(storeKey(PISTI_KEY, masa), table), [table, masa]);

  const people = Object.fromEntries(humans.map((h, i) => [h.id, { name: h.name || `Oyuncu ${i + 1}`, color: i }]));
  const sendRef = useRef<((message: unknown) => void) | null>(null);
  const chat = useChat({ me: hostId, people, enabled: Boolean(room) && remotes.length > 0, locked: false, send: (message: unknown) => sendRef.current?.(message) });
  const voice = useVoice({ game: 'pisti', me: hostId, people, enabled: Boolean(room) && remotes.length > 0, send: (message: unknown) => sendRef.current?.(message) });

  const { status, online, send } = useRoom({
    kind: 'pisti',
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
      if (msg.type === 'play') dispatch({ type: 'play', match: msg.match, seq: msg.seq, seat: seats.indexOf(msg.id), cardId: msg.cardId });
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
      () => dispatch({ type: 'play', match: table.match, seq: table.seq, seat: table.game.turn, cardId: chooseCard(viewFor(table, table.game.turn), table.level) }),
      offline ? TIMING.offline : settleMs(table) + think
    );
    return () => window.clearTimeout(timer);
  }, [auto, offline, table]);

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
    masa?.report({ game: 'pisti', key: `pisti-${match}`, players: seats, winners: winnersOf(game.teams.map((t) => t.total), seats) });
    trackEvent('pisti_bitti', 'pisti', remotes.length ? 'online' : 'bot', game.players.length);
  }, [over, match, remotes.length, game, seats, masa]);

  const start = () => {
    if (humans[0].name.trim()) rememberNames([humans[0].name]);
    trackEvent('pisti_basla', 'pisti', remotes.length ? 'online' : 'bot', table.size);
    dispatch({ type: 'start', match: Date.now(), deck: shuffle(createDeck()), dealer: Math.floor(Math.random() * 4) });
  };
  const friends = () => {
    if (masa) {
      masa.open();
      return;
    }
    if (!room) {
      trackEvent('pisti_oda', 'pisti');
      dispatch({ type: 'room', room: newRoomCode() });
      if (!humans[0].name) dispatch({ type: 'name', id: hostId, name: loadRoster()[0] || '' });
    }
    setSheet('friends');
  };
  const waitingRoom = status === 'open' ? `${remotes.length} kişi katıldı` : 'Bağlanıyor…';
  const partner = view && isPaired(view) ? view.players.find((_, i) => i !== seat && teamOf(i) === teamOf(seat))?.name : null;

  return (
    <Shell title="Pişti" guide={GUIDE_PATH} status={view ? statusText(view) : undefined} onRules={view ? () => setSheet('rules') : undefined} onQuit={view ? () => setSheet('quit') : undefined}>
      {view ? (
        <GameTable
          key={`${match}-${game.round}`}
          view={view}
          talking={talkingSeats(voice, seats)}
          onPlay={(cardId) => dispatch({ type: 'play', match, seq, seat, cardId })}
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
              <button type="button" className={css.primary} onClick={() => dispatch({ type: 'nextRound', deck: shuffle(createDeck()) })}>
                Yeni el
              </button>
            )
          }
        />
      ) : (
        <Menu
          sitters={lineup(table)}
          me={hostId} onOrder={remotes.length && table.size > 2 ? (order) => dispatch({ type: 'order', order }) : undefined}
          size={table.size}
          pairs={table.pairs}
          target={table.target}
          level={table.level}
          people={humans.length}
          bots={humans.length < table.size}
          onPairs={(pairs) => dispatch({ type: 'pairs', pairs })}
          onSize={(size) => dispatch({ type: 'size', size })}
          onTarget={(target) => dispatch({ type: 'target', target })}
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
            <RoomInvite code={room} path={PLAY_PATH} game="Pişti" />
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
