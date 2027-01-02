import { useEffect, useMemo, useRef, useState } from 'react';
import { Flag, Handshake } from 'lucide-react';
import { GUIDE_PATH } from '../../lib/satranc/guide';
import { START_FEN, modeOf } from '../../lib/satranc/modes';
import { other, tableReducer } from '../../lib/satranc/table';
import type { Table } from '../../lib/satranc/types';
import { trackEvent } from '../../utils/analytics.js';
import Shell from '../dost-kazigi/Shell';
import room from '../dost-kazigi/DostKazigi.module.css';
import paper from '../dost-kazigi/Lobby.module.css';
import ChatDock from '../tools/ui/ChatDock.jsx';
import JoinRoom from '../tools/ui/JoinRoom.jsx';
import { useWakeLock } from '../tools/ui/hooks.js';
import { ConfirmSheet } from '../tools/ui/kit.jsx';
import { useMasa } from '../tools/ui/masa.js';
import { deviceId, useRoom } from '../tools/ui/room.js';
import { readStored, writeStored } from '../tools/ui/storage.js';
import { useChat } from '../tools/ui/useChat.js';
import { useVoice } from '../tools/ui/useVoice.js';
import Rules from './Rules';
import Stage from './Stage';
import { usePrefs } from './usePrefs';
import css from './Satranc.module.css';

const SEAT_KEY = 'kuraline_satranc_koltuk_v1';
const EMPTY: Table = { phase: 'menu', match: 0, fen: START_FEN, mode: 'klasik', odds: 'yok', moves: [], hostColor: 'w', result: null, draw: null, takeback: 0, side: 'w', level: 'acemi', host: { id: '', name: '' }, guest: null, away: false, room: null };
const nothing = () => {};

/** Odaya telefondan katılan oyuncu: hamlesini masayı kurana yollar, masanın durumu oradan gelir. */
export default function Guest({ code, onLeave }: { code: string; onLeave: () => void }) {
  const masa = useMasa();
  const [id] = useState<string>(deviceId);
  const [name, setName] = useState<string>(() => {
    if (masa) return masa.name;
    const seat = readStored(SEAT_KEY, null);
    return seat?.code === code ? seat.name : '';
  });
  const [remote, setRemote] = useState<Table | null>(null);
  const [full, setFull] = useState(false);
  const [sheet, setSheet] = useState<'rules' | 'resign' | 'quit' | null>(null);
  const [sent, setSent] = useState<{ match: number; ply: number; uci: string } | null>(null); // yolda olan hamle
  const [prefs, setPrefs] = usePrefs();
  const seated = remote?.guest?.id === id;
  const live = Boolean(seated && remote && remote.phase !== 'menu' && !(remote.away && remote.phase === 'playing'));
  const me = remote ? other(remote.hostColor) : 'b';

  const people = Object.fromEntries(seated && remote ? [[remote.host.id, { name: remote.host.name || 'Masayı kuran', color: 0 }], [id, { name, color: 1 }]] : []);
  const sendRef = useRef<((message: unknown) => void) | null>(null);
  const talk = { me: id, people, enabled: Boolean(seated), send: (message: unknown) => sendRef.current?.(message) };
  const chat = useChat({ ...talk, locked: false });
  const voice = useVoice({ ...talk, game: 'satranc' });
  const { status, online, send } = useRoom({
    kind: 'satranc',
    code: name ? code : null,
    id,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- odadan gelen veri
    onMessage: (msg: any) => {
      if (chat.handle(msg) || voice.handle(msg) || msg.to !== id) return;
      if (msg.type === 'full') setFull(true);
      if (msg.type === 'state' && Array.isArray(msg.table?.moves)) {
        setFull(false);
        setRemote({ ...EMPTY, ...msg.table });
      }
    },
  });
  useWakeLock(Boolean(name));
  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  // Oturana kadar kendini tanıtır; telefon uyanınca durumu yeniden ister
  useEffect(() => {
    if (!name || status !== 'open') return undefined;
    const hello = () => document.visibilityState === 'visible' && send({ type: 'hello', id, name });
    document.addEventListener('visibilitychange', hello);
    hello();
    const timer = seated ? 0 : window.setInterval(hello, 2500);
    return () => {
      document.removeEventListener('visibilitychange', hello);
      window.clearInterval(timer);
    };
  }, [name, status, seated, send, id]);

  // Hamle masaya ulaşana kadar yinelenir; tahtada beklemeden gösterilir
  const pending = sent && remote && sent.match === remote.match && sent.ply === remote.moves.length && remote.phase === 'playing' ? sent : null;
  useEffect(() => {
    if (!pending) return undefined;
    const push = () => send({ type: 'move', id, ...pending });
    push();
    const timer = window.setInterval(push, 1500);
    return () => window.clearInterval(timer);
  }, [pending, send, id]);
  const table = useMemo(() => (remote && pending ? tableReducer(remote, { type: 'move', ...pending, color: other(remote.hostColor) }) : remote) ?? EMPTY, [remote, pending]);

  const leave = () => {
    send({ type: 'leave', id });
    writeStored(SEAT_KEY, null);
    window.setTimeout(onLeave, 150);
  };
  const hostOnline = masa ? masa.hostOnline : online.some((key: string) => key.startsWith('ev-'));
  const lost = status !== 'open' ? 'Bağlantı koptu, yeniden bağlanıyor…' : !hostOnline ? 'Masayı kuranın ekranı kapandı. Açınca oyun sürer.' : '';
  const foe = table.host.name || 'Rakibin';
  const foeDraw = table.draw === table.hostColor;
  const heading = seated
    ? remote?.away
      ? 'Masada bir oyun sürüyor. Bitince sıra sende.'
      : 'Masadasın. Masayı kuran başlatınca taşlar iner.'
    : full
      ? 'Masa dolu'
      : name && status === 'open' && !hostOnline && !masa
        ? 'Bu kodda açık masa bulunamadı'
        : 'Masaya oturuyorsun…';
  const spot = { match: table.match, ply: table.moves.length };

  return (
    <Shell title="Satranç" guide={GUIDE_PATH} status={live ? `Hamle ${Math.floor(table.moves.length / 2) + 1}` : undefined} onRules={live ? () => setSheet('rules') : undefined} onQuit={live ? () => (table.phase === 'over' ? leave() : setSheet('quit')) : undefined}>
      <Stage
        table={table}
        me={me}
        foe={foe}
        myName={name || 'Sen'}
        prefs={prefs}
        setPrefs={setPrefs}
        live={live}
        thinking={false}
        online
        hint={null}
        onHint={nothing}
        onUndo={nothing}
        onMove={(uci) => setSent({ ...spot, uci })}
        menu={
          name ? (
            <>
              <h1 className={css.title}>Satranç</h1>
              <div className={`${paper.slip} ${paper.notice}`} role="status">
                <h2>{heading}</h2>
                {seated ? <p>{lost || `${modeOf(table.mode).label}: ${modeOf(table.mode).note}`}</p> : <p>{full ? 'Satranç iki kişiliktir. Rakip kalkarsa kendiliğinden oturursun.' : `Oda ${code}. Masayı kuran telefonda oyun sayfası açık olmalı.`}</p>}
              </div>
              <div className={`${paper.actions} ${paper.pair}`}>
                <button type="button" className={room.secondary} onClick={leave}>
                  {seated ? 'Masadan kalk' : 'Geri dön'}
                </button>
                <button type="button" className={room.secondary} onClick={() => setSheet('rules')}>
                  Nasıl oynanır?
                </button>
              </div>
            </>
          ) : (
            <JoinRoom
              code={code}
              game="Satranç"
              onCancel={onLeave}
              onJoin={(value: string) => {
                trackEvent('satranc_katil', 'satranc');
                writeStored(SEAT_KEY, { code, name: value });
                setName(value);
              }}
            />
          )
        }
        actions={
          <>
            <button type="button" onClick={() => send({ type: 'draw', id, ...spot })} disabled={table.draw === me || table.phase !== 'playing'}>
              <Handshake size={20} aria-hidden />
              {foeDraw ? 'Kabul et' : table.draw === me ? 'Soruldu' : 'Berabere'}
            </button>
            <button type="button" onClick={() => setSheet('resign')}>
              <Flag size={20} aria-hidden />
              Bırak
            </button>
          </>
        }
        note={lost ? <p>{lost}</p> : foeDraw ? <p>{foe} beraberlik teklif etti. Hamle yaparsan teklif düşer.</p> : null}
        result={<p>{lost || 'Rövanşı masayı kuran başlatır.'}</p>}
      />
      <ChatDock chat={chat} voice={voice} plain />
      {sheet === 'rules' ? <Rules onClose={() => setSheet(null)} /> : null}
      {sheet === 'resign' ? <ConfirmSheet title="Oyunu bırak" text={`Bırakırsan ${foe} kazanır.`} confirmText="Bırak" onClose={() => setSheet(null)} onConfirm={() => send({ type: 'resign', id, match: table.match })} /> : null}
      {sheet === 'quit' ? <ConfirmSheet title="Masadan kalk" text="Kalkarsan bu oyun yarıda kalır." confirmText="Kalk" onClose={() => setSheet(null)} onConfirm={leave} /> : null}
    </Shell>
  );
}
