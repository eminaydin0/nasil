import { useEffect, useRef, useState } from 'react';
import type { GuestTable } from '../../lib/dostKazigi/table';
import type { Move } from '../../lib/dostKazigi/types';
import { trackEvent } from '../../utils/analytics.js';
import ChatDock from '../tools/ui/ChatDock.jsx';
import JoinRoom from '../tools/ui/JoinRoom.jsx';
import { useWakeLock } from '../tools/ui/hooks.js';
import { deviceId, useRoom } from '../tools/ui/room.js';
import { readStored, writeStored } from '../tools/ui/storage.js';
import { useChat } from '../tools/ui/useChat.js';
import GameTable from './GameTable';
import Rules from './Rules';
import Seats from './Seats';
import Shell from './Shell';
import css from './DostKazigi.module.css';

const SEAT_KEY = 'kuraline_dost_koltuk_v1';

/** Odaya telefondan katılan oyuncu: kendi elini görür, hamlesini masayı kurana yollar. */
export default function Guest({ code, onLeave }: { code: string; onLeave: () => void }) {
  const [id] = useState<string>(deviceId);
  const [name, setName] = useState<string>(() => {
    const seat = readStored(SEAT_KEY, null);
    return seat?.code === code ? seat.name : '';
  });
  const [table, setTable] = useState<GuestTable | null>(null);
  const [full, setFull] = useState(false);
  const [rules, setRules] = useState(false);
  const [sent, setSent] = useState<{ match: number; seq: number; move: Move } | null>(null); // yolda olan hamle
  const view = table?.view ?? null;
  const seated = Boolean(table?.humans.some((h) => h.id === id));

  const people = Object.fromEntries((table?.humans ?? []).map((h, i) => [h.id, { name: h.name || `Oyuncu ${i + 1}`, color: i }]));
  const sendRef = useRef<((message: unknown) => void) | null>(null);
  const chat = useChat({ me: id, people, enabled: seated, locked: false, send: (message: unknown) => sendRef.current?.(message) });
  const { status, online, send } = useRoom({
    kind: 'dost',
    code: name ? code : null,
    id,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- odadan gelen veri
    onMessage: (msg: any) => {
      if (chat.handle(msg) || msg.to !== id) return;
      if (msg.type === 'full') setFull(true);
      if (msg.type === 'state' && Array.isArray(msg.table?.humans)) {
        setFull(false);
        setTable(msg.table);
      }
    },
  });
  useWakeLock(Boolean(name));
  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  // Masaya oturana kadar kendini tanıtır; telefon uyanınca durumu yeniden ister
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

  // Hamle masaya ulaşana kadar yinelenir; aynı numaralı ikinci hamleyi masa yok sayar
  const pending = sent && view && sent.match === view.match && sent.seq === view.seq ? sent : null;
  useEffect(() => {
    if (!pending) return undefined;
    const push = () => send({ type: 'play', id, ...pending });
    push();
    const timer = window.setInterval(push, 1500);
    return () => window.clearInterval(timer);
  }, [pending, send, id]);

  const leave = () => {
    send({ type: 'leave', id });
    writeStored(SEAT_KEY, null);
    window.setTimeout(onLeave, 150);
  };
  const extras = (
    <>
      <ChatDock chat={chat} plain />
      {rules ? <Rules onClose={() => setRules(false)} /> : null}
    </>
  );

  if (!name) {
    return (
      <Shell>
        <div className={css.menu}>
          <JoinRoom
            code={code}
            game="Dost Kazığı"
            onCancel={onLeave}
            onJoin={(value: string) => {
              trackEvent('dost_kazigi_katil', 'dost-kazigi');
              writeStored(SEAT_KEY, { code, name: value });
              setName(value);
            }}
          />
        </div>
      </Shell>
    );
  }

  const hostOnline = online.some((key: string) => key.startsWith('ev-'));
  const lost = status !== 'open' ? 'Bağlantı koptu, yeniden bağlanıyor…' : !hostOnline ? 'Masayı kuranın ekranı kapandı. Açınca oyun sürer.' : '';

  if (view && seated) {
    const away = view.players[view.me].away;
    return (
      <Shell view={view} onRules={() => setRules(true)} onQuit={leave}>
        <GameTable
          key={`${view.match}-${view.round}`}
          view={view}
          busy={Boolean(pending)}
          onPlay={(move) => setSent({ match: view.match, seq: view.seq, move })}
          note={
            lost ? (
              <p>{lost}</p>
            ) : away ? (
              <button type="button" className={css.primary} onClick={() => send({ type: 'hello', id, name })}>
                Yerine bot oynuyor, oyuna dön
              </button>
            ) : null
          }
          result={<p>{lost || `Masayı kuran “${view.phase === 'matchEnd' ? 'Yeni maç' : 'Yeni tur'}” deyince devam eder.`}</p>}
        />
        {extras}
      </Shell>
    );
  }

  const title = seated
    ? table?.playing
      ? 'Maç sürüyor. Bitince sen de masadasın.'
      : 'Masadasın. Masayı kuran başlatınca kartlar dağıtılır.'
    : full
      ? 'Masa dolu'
      : status === 'open' && !hostOnline
        ? 'Bu kodda açık masa bulunamadı'
        : 'Masaya oturuyorsun…';
  const detail = seated
    ? `Masadakiler: ${table?.sitters.map((s) => s.name).join(', ')}`
    : full
      ? 'Bu masada 4 kişi var. Biri kalkarsa kendiliğinden oturursun.'
      : `Oda ${code}. Kodu kontrol et; masayı kuran telefonda oyun sayfası açık olmalı.`;
  return (
    <Shell>
      <div className={css.menu} role="status">
        <h1 className={css.wait}>{title}</h1>
        {seated && !lost && table && !table.playing && table.sitters.length > 2 ? (
          <Seats sitters={table.sitters} me={id} onSit={(seat) => send({ type: 'sit', id, seat })} />
        ) : (
          <p className={css.menuNote}>{seated && lost ? lost : detail}</p>
        )}
        <button type="button" className={css.secondary} onClick={() => setRules(true)}>
          Nasıl oynanır?
        </button>
        <button type="button" className={css.link} onClick={leave}>
          {seated ? 'Masadan kalk' : 'Geri dön'}
        </button>
      </div>
      {extras}
    </Shell>
  );
}
