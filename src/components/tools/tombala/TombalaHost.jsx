import { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, MessageCircle, Pause, Play, Printer, QrCode, Undo2, UserPlus, X } from 'lucide-react';
import { remainingNumbers } from '../../../lib/tombala';
import {
  MAX_TABLE, PRIZES, addBot, addPlayer, claim, drawNext, freshPrizes, playerName,
  redeal, removePlayer, sanitizeTable, startGame, undoDraw,
} from '../../../lib/tombalaGame';
import { ConfirmSheet, RosterChips, Segment, Sheet, Switch } from '../ui/kit';
import { tint } from '../ui/tint';
import { useStored, useWakeLock } from '../ui/hooks';
import { loadRoster, rememberNames } from '../ui/roster';
import { atMasa, savedGame, storeKey, useMasa, useMasaSeats } from '../ui/masa';
import { deviceId, newRoomCode, useRoom } from '../ui/room';
import { TOMBALA_KEY } from '../ui/saved';
import RoomInvite from '../ui/RoomInvite';
import ShareSheet from '../ui/ShareSheet';
import { unlockAudio } from '../party/useCountdown';
import TombalaTable from './TombalaTable';

const PATH = '/araclar/tombala';
const SPEEDS = [2, 4, 6, 9];
const isTyping = (node) => ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A', 'SUMMARY'].includes(node?.tagName);

/** Masayı kuran telefon: kadro, çekiliş ve oda yayını burada. */
export default function TombalaHost({ onPrint }) {
  const masa = useMasa();
  const [hostId] = useState(() => `ev-${deviceId()}`);
  const [table, setTable] = useStored(storeKey(TOMBALA_KEY, masa), () => {
    const raw = savedGame(TOMBALA_KEY, masa);
    const t = sanitizeTable(raw, hostId);
    if (!raw) t.players[0].name = loadRoster()[0] || '';
    return atMasa(t, masa);
  });
  const [sheet, setSheet] = useState(null);
  const [draft, setDraft] = useState('');
  const [auto, setAuto] = useState(0);
  const [rolling, setRolling] = useState(null);
  const roll = useRef(0);
  useWakeLock(table.phase === 'play');

  const { status, online, send } = useRoom({
    kind: 'tombala',
    code: table.room,
    id: hostId,
    onMessage: (msg) => {
      if (typeof msg.id !== 'string') return;
      if (msg.type === 'hello') {
        setTable((t) => addPlayer(t, { id: msg.id, name: msg.name, kind: 'remote' }));
        send({ type: 'state', table });
      }
      const isGuest = table.players.some((p) => p.id === msg.id && p.kind === 'remote');
      if (!isGuest) return;
      if (msg.type === 'claim') setTable((t) => claim(t, msg.id));
      if (msg.type === 'redeal') setTable((t) => redeal(t, msg.id));
      if (msg.type === 'leave') setTable((t) => removePlayer(t, msg.id));
    },
  });

  // Her değişiklik ve her yeni bağlantı odaya yayınlanır
  const crowd = online.length;
  useEffect(() => {
    if (status === 'open') send({ type: 'state', table });
  }, [table, status, crowd, send]);

  useMasaSeats(masa, table.players.filter((p) => p.kind === 'remote').map((p) => p.id), (id) => setTable((t) => removePlayer(t, id)));
  const { phase, game, drawn, prizes, players } = table;
  useEffect(() => {
    if (phase === 'over' && prizes[3]) masa?.report({ game: 'tombala', key: `tombala-${game}-${drawn.slice(0, 12).join('')}`, players: players.map((p) => p.id), winners: prizes[3].who });
  }, [phase, game, drawn, prizes, players, masa]);

  const paper = table.players.length === 0;
  const playing = table.phase === 'play';
  const empty = table.drawn.length >= 90;
  const autoOn = auto > 0 && playing && !empty;
  const celebrating = table.drawn.length > 0 && freshPrizes(table).length > 0;

  const draw = useCallback(() => {
    if (roll.current || table.phase !== 'play') return;
    unlockAudio();
    const pool = remainingNumbers(table.drawn);
    if (!pool.length) return;
    let ticks = 15;
    roll.current = window.setInterval(() => {
      ticks -= 1;
      if (ticks > 0) {
        setRolling(pool[Math.floor(Math.random() * pool.length)]);
        return;
      }
      window.clearInterval(roll.current);
      roll.current = 0;
      setRolling(null);
      setTable((t) => drawNext(t));
    }, 60);
  }, [table, setTable]);

  useEffect(() => () => window.clearInterval(roll.current), []);

  useEffect(() => {
    if (!autoOn || rolling !== null) return undefined;
    // Çinko çıkınca masa sevinsin diye biraz bekler
    const id = window.setTimeout(draw, (auto + (celebrating ? 4 : 0)) * 1000);
    return () => window.clearTimeout(id);
  }, [autoOn, auto, rolling, celebrating, draw]);

  useEffect(() => {
    if (!playing) return undefined;
    const onKey = (event) => {
      if (event.key !== ' ' || isTyping(event.target)) return;
      event.preventDefault();
      draw();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playing, draw]);

  const openRoom = () => {
    if (masa) {
      masa.open();
      return;
    }
    if (!table.room) setTable({ ...table, room: newRoomCode() });
    setSheet('invite');
  };
  const start = () => {
    unlockAudio();
    rememberNames(table.players.filter((p) => p.kind !== 'bot' && p.kind !== 'remote').map((p) => p.name));
    setTable(startGame(table));
  };
  const seatSelf = (t) => (t.players.length ? t : { ...t, players: [{ id: hostId, name: loadRoster()[0] || '', kind: 'host', cards: [] }] });
  const toLobby = () => {
    setAuto(0);
    setTable(seatSelf({ ...table, phase: 'lobby', drawn: [], prizes: {} }));
  };
  const addLocal = (name) => {
    if (!name.trim()) return;
    setTable(addPlayer(table, { id: `yerel-${Date.now()}`, name, kind: 'local' }));
    setDraft('');
    setSheet(null);
  };

  const inviteSheet =
    sheet === 'invite' && table.room ? (
      <Sheet title="Telefonundan katılsınlar" onClose={() => setSheet(null)}>
        <RoomInvite code={table.room} path={PATH} game="Tombala" />
        <p className="tk-note tk-note--center" role="status">
          {status === 'open' ? `${table.players.filter((p) => p.kind === 'remote').length} kişi katıldı` : 'Bağlanıyor…'}
        </p>
      </Sheet>
    ) : null;

  if (table.phase === 'lobby') {
    const full = table.players.length >= MAX_TABLE;
    return (
      <div className="tk-narrow tk-stack tk-stack--lg">
        <div className="tk-stack">
          <p className="tk-title">Masada kim var?</p>
          <ul className="tk-players">
            {table.players.map((player, i) => (
              <li key={player.id} style={tint(i)}>
                <span className="tk-dot" aria-hidden />
                {player.kind === 'host' ? (
                  <input
                    className="tk-input"
                    value={player.name}
                    maxLength={20}
                    placeholder="Adını yaz"
                    aria-label="Adın"
                    autoComplete="off"
                    onChange={(event) => setTable({ ...table, players: table.players.map((p) => (p.id === player.id ? { ...p, name: event.target.value } : p)) })}
                  />
                ) : (
                  <span>
                    {playerName(player, i)} <small>· {{ bot: 'bilgisayar', local: 'bu telefondan', remote: 'kendi telefonundan' }[player.kind]}</small>
                  </span>
                )}
                {player.kind !== 'host' ? (
                  <button type="button" className="tk-iconbtn tk-iconbtn--bare" onClick={() => setTable(removePlayer(table, player.id))} aria-label={`${playerName(player, i)} çıkar`}>
                    <X size={18} aria-hidden />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          <button type="button" className="tk-btn" onClick={openRoom} disabled={full}>
            <QrCode size={18} aria-hidden />
            Arkadaşlarını çağır
          </button>
          <div className="tk-row">
            <button type="button" className="tk-btn tk-btn--quiet tk-grow" onClick={() => setSheet('local')} disabled={full}>
              <UserPlus size={17} aria-hidden />
              Bu telefondan
            </button>
            <button type="button" className="tk-btn tk-btn--quiet tk-grow" onClick={() => setTable(addBot(table))} disabled={full}>
              <Bot size={17} aria-hidden />
              Bilgisayar ekle
            </button>
          </div>
        </div>
        <div>
          <span className="tk-label">Kişi başı kaç kart?</span>
          <Segment label="Kart sayısı" value={table.each} onChange={(each) => setTable({ ...table, each })} options={[1, 2, 3].map((n) => ({ value: n, label: n }))} />
        </div>
        <Switch label="Çinkoyu herkes kendisi söylesin" checked={table.manual} onChange={(manual) => setTable({ ...table, manual })} />
        <button type="button" className="tk-btn tk-btn--main tk-btn--big" onClick={start}>
          Kartları dağıt
        </button>
        <div className="tk-row tk-row--center">
          {masa ? null : (
          <button type="button" className="tk-link" onClick={() => setTable(startGame({ ...table, players: [], room: null }))}>
            Kâğıt kartla oynuyoruz, yalnız torba
          </button>
          )}
          <button type="button" className="tk-link" onClick={onPrint}>
            <Printer size={15} aria-hidden style={{ display: 'inline', marginRight: 4 }} />
            Kart yazdır
          </button>
        </div>

        {inviteSheet}
        {sheet === 'local' ? (
          <Sheet title="Bu telefondan oynayacak kişi" onClose={() => setSheet(null)}>
            <form
              className="tk-stack"
              onSubmit={(event) => {
                event.preventDefault();
                addLocal(draft);
              }}
            >
              <input className="tk-input" value={draft} maxLength={20} onChange={(event) => setDraft(event.target.value)} placeholder="Adı" aria-label="Oyuncu adı" autoComplete="off" />
              <RosterChips exclude={table.players.map((p) => p.name)} onPick={addLocal} />
              <button type="submit" className="tk-btn tk-btn--main" disabled={!draft.trim()}>
                Masaya ekle
              </button>
            </form>
          </Sheet>
        ) : null}
      </div>
    );
  }

  const over = table.phase === 'over';
  const nameOf = (id) => playerName(table.players.find((p) => p.id === id) || { name: '?' });
  const mine = table.players.filter((p) => p.kind === 'host' || p.kind === 'local').map((p) => p.id);

  return (
    <>
      <TombalaTable
        table={table}
        mine={mine}
        online={table.room ? online : null}
        rolling={rolling}
        voiceDefault
        onClaim={(id) => setTable((t) => claim(t, id))}
        onRedeal={(id) => setTable((t) => redeal(t, id))}
        controls={
          over ? null : (
            <>
              <button type="button" className="tk-btn tk-btn--main tk-btn--big tk-btn--block" onClick={draw} disabled={rolling !== null || empty}>
                {empty ? 'Torba boşaldı' : 'Sayı çek'}
              </button>
              <div className="tk-row">
                <button type="button" className={`tk-chip${autoOn ? ' tk-chip--on' : ''}`} aria-pressed={autoOn} onClick={() => setAuto(autoOn ? 0 : 4)} disabled={empty}>
                  {autoOn ? <Pause size={15} aria-hidden /> : <Play size={15} aria-hidden />}
                  {autoOn ? 'Durdur' : 'Kendi çeksin'}
                </button>
                {autoOn ? (
                  <button type="button" className="tk-chip" onClick={() => setAuto(SPEEDS[(SPEEDS.indexOf(auto) + 1) % SPEEDS.length])} aria-label="Çekme hızını değiştir">
                    {auto} sn
                  </button>
                ) : null}
                {paper ? (
                  <button type="button" className="tk-chip" onClick={() => setTable(undoDraw(table))} disabled={!table.drawn.length || rolling !== null}>
                    <Undo2 size={15} aria-hidden />
                    Geri al
                  </button>
                ) : null}
              </div>
            </>
          )
        }
      >
        {over ? (
          <div className="tk-row">
            <button type="button" className="tk-btn tk-btn--main tk-grow" onClick={start}>
              Yeniden oyna
            </button>
            <button type="button" className="tk-btn tk-btn--wa tk-grow" onClick={() => setSheet('share')}>
              <MessageCircle size={18} aria-hidden />
              Sonucu gruba at
            </button>
          </div>
        ) : null}
      </TombalaTable>

      <div className="tk-row tk-row--center" style={{ marginTop: '1rem' }}>
        {!paper ? (
          <button type="button" className="tk-btn tk-btn--quiet" onClick={openRoom}>
            <QrCode size={17} aria-hidden />
            {table.room ? `Oda ${table.room}` : 'Arkadaşlarını çağır'}
          </button>
        ) : null}
        <button type="button" className="tk-btn tk-btn--quiet" onClick={() => (over || !table.drawn.length ? toLobby() : setSheet('quit'))}>
          Masaya dön
        </button>
      </div>

      {inviteSheet}
      {sheet === 'quit' ? (
        <ConfirmSheet title="Oyunu bırak" text="Çekilen sayılar silinir, masadakiler kalır." confirmText="Bırak" onClose={() => setSheet(null)} onConfirm={toLobby} />
      ) : null}
      {sheet === 'share' ? (
        <ShareSheet
          onClose={() => setSheet(null)}
          data={{
            tool: 'Tombala',
            path: PATH,
            heading: `${table.prizes[3].who.map(nameOf).join(' ve ')} tombala yaptı`,
            sub: `${table.drawn.length} sayıda bitti`,
            rows: [1, 2, 3].filter((k) => table.prizes[k]).map((k) => ({ name: table.prizes[k].who.map(nameOf).join(', '), value: PRIZES[k], lead: k === 3 })),
          }}
        />
      ) : null}
    </>
  );
}
