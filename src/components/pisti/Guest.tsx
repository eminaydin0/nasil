import { useEffect, useRef, useState } from 'react';
import { GUIDE_PATH } from '../../lib/pisti/guide';
import type { GuestTable } from '../../lib/pisti/table';
import { trackEvent } from '../../utils/analytics.js';
import ChatDock from '../tools/ui/ChatDock.jsx';
import JoinRoom from '../tools/ui/JoinRoom.jsx';
import { useWakeLock } from '../tools/ui/hooks.js';
import { deviceId, useRoom } from '../tools/ui/room.js';
import { readStored, writeStored } from '../tools/ui/storage.js';
import { useChat } from '../tools/ui/useChat.js';
import { useVoice } from '../tools/ui/useVoice.js';
import Seats from '../dost-kazigi/Seats';
import Shell from '../dost-kazigi/Shell';
import css from '../dost-kazigi/DostKazigi.module.css';
import GameTable from './Table';
import Rules from './Rules';
import { statusText, talkingSeats } from './status';

const SEAT_KEY = 'kuraline_pisti_koltuk_v1';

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
  const [sent, setSent] = useState<{ match: number; seq: number; cardId: string } | null>(null); // yolda olan hamle
  const view = table?.view ?? null;
  const seated = Boolean(table?.humans.some((h) => h.id === id));

  const people = Object.fromEntries((table?.humans ?? []).map((h, i) => [h.id, { name: h.name || `Oyuncu ${i + 1}`, color: i }]));
  const sendRef = useRef<((message: unknown) => void) | null>(null);
  const chat = useChat({ me: id, people, enabled: seated, locked: false, send: (message: unknown) => sendRef.current?.(message) });
  const voice = useVoice({ game: 'pisti', me: id, people, enabled: seated, send: (message: unknown) => sendRef.current?.(message) });
  const { status, online, send } = useRoom({
    kind: 'pisti',
    code: name ? code : null,
    id,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- odadan gelen veri
    onMessage: (msg: any) => {
      if (chat.handle(msg) || voice.handle(msg) || msg.to !== id) return;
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
      <ChatDock chat={chat} voice={voice} plain />
      {rules ? <Rules onClose={() => setRules(false)} /> : null}
    </>
  );

  if (!name) {
    return (
      <Shell title="Pişti" guide={GUIDE_PATH}>
        <div className={css.menu}>
          <JoinRoom
            code={code}
            game="Pişti"
            onCancel={onLeave}
            onJoin={(value: string) => {
              trackEvent('pisti_katil', 'pisti');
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
      <Shell title="Pişti" guide={GUIDE_PATH} status={statusText(view)} onRules={() => setRules(true)} onQuit={leave}>
        <GameTable
          key={`${view.match}-${view.round}`}
          view={view}
          talking={talkingSeats(voice, table?.seats)}
          busy={Boolean(pending)}
          onPlay={(cardId) => setSent({ match: view.match, seq: view.seq, cardId })}
          note={
            lost ? (
              <p>{lost}</p>
            ) : away ? (
              <button type="button" className={css.primary} onClick={() => send({ type: 'hello', id, name })}>
                Yerine bot oynuyor, oyuna dön
              </button>
            ) : null
          }
          result={<p>{lost || `Masayı kuran “${view.phase === 'matchEnd' ? 'Yeni maç' : 'Yeni el'}” deyince devam eder.`}</p>}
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
    <Shell title="Pişti" guide={GUIDE_PATH}>
      <div className={css.menu} role="status">
        <h1 className={css.wait}>{title}</h1>
        {seated && !lost && table && !table.playing && table.sitters.length > 2 ? (
          <Seats sitters={table.sitters} me={id} paired={table.pairs} onSit={(seat) => send({ type: 'sit', id, seat })} />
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
