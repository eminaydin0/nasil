import { useEffect, useRef, useState } from 'react';
import { GUIDE_PATH } from '../../lib/batak/guide';
import type { GuestTable } from '../../lib/batak/table';
import type { Move } from '../../lib/batak/types';
import { trackEvent } from '../../utils/analytics.js';
import ChatDock from '../tools/ui/ChatDock.jsx';
import { useWakeLock } from '../tools/ui/hooks.js';
import { useMasa } from '../tools/ui/masa.js';
import { deviceId, useRoom } from '../tools/ui/room.js';
import { readStored, writeStored } from '../tools/ui/storage.js';
import { useChat } from '../tools/ui/useChat.js';
import { useVoice } from '../tools/ui/useVoice.js';
import { Join, Waiting } from '../dost-kazigi/Lobby';
import SceneCards from './SceneCards';
import { talkingSeats } from '../pisti/status';
import Shell from '../dost-kazigi/Shell';
import css from '../dost-kazigi/DostKazigi.module.css';
import GameTable from './Table';
import Rules from './Rules';
import Status from './Status';

const SEAT_KEY = 'kuraline_batak_koltuk_v1';

/** Odaya telefondan katılan oyuncu: kendi elini görür, hamlesini masayı kurana yollar. */
export default function Guest({ code, onLeave }: { code: string; onLeave: () => void }) {
  const masa = useMasa();
  const [id] = useState<string>(deviceId);
  const [name, setName] = useState<string>(() => {
    if (masa) return masa.name;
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
  const voice = useVoice({ game: 'batak', me: id, people, enabled: seated, send: (message: unknown) => sendRef.current?.(message) });
  const { status, online, send } = useRoom({
    kind: 'batak',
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
    const push = () => send({ type: 'move', id, ...pending });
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
      <Shell title="Batak" guide={GUIDE_PATH}>
        <Join
          title="Batak"
          cards={<SceneCards />}
          code={code}
          onCancel={onLeave}
          onJoin={(value: string) => {
            trackEvent('batak_katil', 'batak');
            writeStored(SEAT_KEY, { code, name: value });
            setName(value);
          }}
        />
      </Shell>
    );
  }

  const hostOnline = masa ? masa.hostOnline : online.some((key: string) => key.startsWith('ev-'));
  const lost = status !== 'open' ? 'Bağlantı koptu, yeniden bağlanıyor…' : !hostOnline ? 'Masayı kuranın ekranı kapandı. Açınca oyun sürer.' : '';

  if (view && seated) {
    const away = view.players[view.me].away;
    return (
      <Shell title="Batak" guide={GUIDE_PATH} status={<Status view={view} />} onRules={() => setRules(true)} onQuit={leave}>
        <GameTable
          key={`${view.match}-${view.deal}`}
          view={view}
          talking={talkingSeats(voice, table?.seats)}
          busy={Boolean(pending)}
          onMove={(move) => setSent({ match: view.match, seq: view.seq, move })}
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
      : status === 'open' && !hostOnline && !masa
        ? 'Bu kodda açık masa bulunamadı'
        : 'Masaya oturuyorsun…';
  const detail = full
    ? 'Bu masada 4 kişi var. Biri kalkarsa kendiliğinden oturursun.'
    : `Oda ${code}. Kodu kontrol et; masayı kuran telefonda oyun sayfası açık olmalı.`;
  return (
    <Shell title="Batak" guide={GUIDE_PATH}>
      <Waiting
        title="Batak"
        cards={<SceneCards />}
        sitters={seated && table ? table.sitters : null}
        me={id}
        paired={table?.mode === 'esli'}
        onSit={seated && !lost && !table?.playing ? (seat) => send({ type: 'sit', id, seat }) : undefined}
        heading={title}
        detail={seated ? lost : detail}
        seated={Boolean(seated)}
        onRules={() => setRules(true)}
        onLeave={leave}
      />
      {extras}
    </Shell>
  );
}
