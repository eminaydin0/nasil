import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Plus } from 'lucide-react';
import { sanitizeTable, seatName } from '../../../lib/ishGame';
import { useWakeLock } from '../ui/hooks';
import { useMasa } from '../ui/masa';
import { deviceId, useRoom } from '../ui/room';
import { readStored, writeStored } from '../ui/storage';
import JoinRoom from '../ui/JoinRoom';
import ChatDock from '../ui/ChatDock';
import { useChat } from '../ui/useChat';
import { useVoice } from '../ui/useVoice';
import { unlockAudio, useCountdown } from '../party/useCountdown';
import { AnswerSheet, CheckTable, Leaderboard, LetterBar, RoundTable, StopNews, WinnerHero } from './IshViews';
import { AnswersIn, CategoryReveal, RevealNav, RoundSummary } from './IshReveal';
import { ReadyPanel } from './IshReady';
import { useDraft } from './useDraft';
import ShareSheet from '../ui/ShareSheet';
import { ishShareData } from './shareData';
import { trackEvent } from '../../../utils/analytics';

const SEAT_KEY = 'kuraline_ish_koltuk_v1';

/** Odaya telefondan katılan oyuncu: cevaplarını yazar, puanı masayı kuran telefondan görür. */
export default function IshGuest({ code, onLeave }) {
  const masa = useMasa();
  const [id] = useState(deviceId);
  const [name, setName] = useState(() => {
    if (masa) return masa.name;
    const seat = readStored(SEAT_KEY, null);
    return seat?.code === code ? seat.name : '';
  });
  const [table, setTable] = useState(null);
  const [startAt, setStartAt] = useState(0); // geri sayımın bittiği an, bu telefonun saatiyle
  const [sharing, setSharing] = useState(false);
  const [values, setValues] = useDraft(table);
  const timer = useCountdown();
  const seated = table?.players.filter((p) => p.kind !== 'local') || [];
  const sendRef = useRef(null);
  const people = Object.fromEntries(seated.map((p) => [p.id, { name: seatName(p, table.players.indexOf(p)), color: table.players.indexOf(p) }]));
  const chat = useChat({
    me: id,
    people,
    enabled: Boolean(table?.chat) && seated.some((p) => p.id === id),
    locked: table?.phase === 'write',
    send: (message) => sendRef.current?.(message),
  });
  const voice = useVoice({ game: 'isim-sehir-hayvan', me: id, people, enabled: seated.some((p) => p.id === id), send: (message) => sendRef.current?.(message) });
  const { status, online, send } = useRoom({
    kind: 'ish',
    code: name ? code : null,
    id,
    onMessage: (msg) => {
      if (chat.handle(msg) || voice.handle(msg) || msg.type !== 'state') return;
      const next = sanitizeTable(msg.table, '');
      if (next.phase !== 'write') timer.stop();
      else if (next.round !== table?.round || table.phase !== 'write' || next.endsAt !== table.endsAt) timer.start(Math.max(1, Number(msg.left) || 1));
      setTable(next);
      // Yalnız sayım başlarken ya da biterken güncellenir; her yayında kaymasın
      setStartAt((prev) => (!next.startsAt ? 0 : prev || Date.now() + Math.max(0, Number(msg.startIn) || 0)));
    },
  });
  useWakeLock(Boolean(name));
  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  const me = table?.players.find((p) => p.id === id);
  const hostOnline = masa ? masa.hostOnline : online.some((key) => key.startsWith('ev-'));

  useEffect(() => {
    if (!name || status !== 'open') return undefined;
    const hello = () => document.visibilityState === 'visible' && send({ type: 'hello', id, name });
    document.addEventListener('visibilitychange', hello);
    let interval = 0;
    if (!me) {
      hello();
      interval = window.setInterval(hello, 2500);
    }
    return () => {
      document.removeEventListener('visibilitychange', hello);
      window.clearInterval(interval);
    };
  }, [name, status, me, send, id]);

  // Stop denince yazdıklarını yollar; masaya ulaşana kadar tekrarlar
  const missing = table?.phase === 'check' && me && !table.answers[id];
  const round = table?.round;
  useEffect(() => {
    if (!missing) return undefined;
    const push = () => send({ type: 'answers', id, round, answers: values });
    push();
    const interval = window.setInterval(push, 1500);
    return () => window.clearInterval(interval);
  }, [missing, round, values, send, id]);

  // Yeni aşama hep sayfanın başından görünür (yazarken klavye sayfayı kaydırır)
  const phase = table?.phase;
  useEffect(() => {
    if (phase) window.scrollTo({ top: 0 });
  }, [phase]);

  const leave = () => {
    send({ type: 'leave', id });
    writeStored(SEAT_KEY, null);
    window.setTimeout(onLeave, 150);
  };
  // Misafir masadan kalkınca bu telefonda kendi masası açılır
  const ownTable = () => {
    trackEvent('ish_own_table', 'isim-sehir-hayvan');
    window.scrollTo({ top: 0 });
    leave();
  };

  if (!name) {
    return (
      <JoinRoom
        code={code}
        game="İsim Şehir"
        onCancel={onLeave}
        onJoin={(value) => {
          unlockAudio();
          trackEvent('ish_join', 'isim-sehir-hayvan');
          writeStored(SEAT_KEY, { code, name: value });
          setName(value);
        }}
      />
    );
  }

  if (!me) {
    return (
      <div className="tk-narrow tk-stack tk-note--center" role="status">
        <p className="tk-title">{status === 'open' && !hostOnline && !masa ? 'Bu kodda açık masa bulunamadı' : 'Masaya oturuyorsun…'}</p>
        {masa ? null : <p className="tk-note">Oda {code}. Kodu kontrol et; masayı kuran telefonda isim şehir sayfası açık olmalı. Açılınca kendiliğinden oturursun.</p>}
        <button type="button" className="tk-btn tk-btn--quiet" onClick={leave}>
          Geri dön, kodu değiştir
        </button>
      </div>
    );
  }

  const ready = (
    <ReadyPanel
      table={table}
      me={id}
      needed={table.players.filter((p) => p.kind !== 'remote' || online.includes(p.id)).map((p) => p.id)}
      until={startAt}
      onReady={(on) => send({ type: 'ready', id, round: table.round, on })}
    />
  );
  const lost = status !== 'open' ? 'Bağlantı koptu, yeniden bağlanıyor…' : !hostOnline ? 'Masayı kuranın ekranı kapandı. Açınca oyun sürer.' : '';

  const layout = { write: 'ish-write', check: 'ish-wide ish-check', lobby: 'tk-narrow' }[table.phase] || 'ish-wide';
  return (
    <div className={`${layout} tk-stack`}>
      {lost ? <p className="tk-note tk-note--bad">{lost}</p> : null}
      {table.phase === 'write' ? (
        <>
          <LetterBar
            letter={table.letter}
            left={timer.left}
            total={table.duration}
            note={`${table.round}. harf`}
            count={table.categories.length}
            filled={table.categories.filter((_, i) => values[i]?.trim()).length}
            voice={voice}
          />
          <StopNews table={table} me={id} />
          <AnswerSheet
            table={table}
            values={values}
            onChange={setValues}
            done={table.done.includes(id)}
            onDone={() => send({ type: 'answers', id, round, answers: values, stop: true })}
          />
        </>
      ) : table.phase === 'check' ? (
        table.reveal < 0 ? (
          <AnswersIn table={table} waiting={0} />
        ) : (
          <>
            {table.reveal < table.categories.length ? <CategoryReveal table={table} step={table.reveal} /> : <RoundSummary table={table} />}
            <RevealNav table={table} step={table.reveal} />
            {table.reveal >= table.categories.length ? (
              <details className="ish-all">
                <summary>Bütün cevapları gör</summary>
                <CheckTable table={table} />
              </details>
            ) : null}
          </>
        )
      ) : table.phase === 'lobby' ? (
        <>
          <p className="tk-title">Masadasın. Herkes hazır deyince harf çekilir.</p>
          {ready}
        </>
      ) : (
        <div className="ish-split">
          <div className="tk-stack ish-main">
            {table.phase === 'over' ? <WinnerHero table={table} /> : null}
            <Leaderboard table={table} me={id} />
            <RoundTable table={table} />
          </div>
          <div className="tk-stack ish-side">
            {ready}
            {table.phase === 'over' ? (
              <>
                <button type="button" className="tk-btn tk-btn--wa tk-btn--big tk-btn--block" onClick={() => setSharing(true)}>
                  <MessageCircle size={18} aria-hidden />
                  Gruba at
                </button>
                {masa ? null : (
                <section className="ish-cta">
                  <strong>Sıradaki masayı sen kur</strong>
                  <p>Harfi sen çek, başka bir grubu sen çağır. Uygulama da üyelik de yok, bağlantı yeter.</p>
                  <button type="button" className="tk-btn tk-btn--main tk-btn--block" onClick={ownTable}>
                    <Plus size={18} aria-hidden />
                    Kendi masanı kur
                  </button>
                </section>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}
      {sharing ? <ShareSheet onClose={() => setSharing(false)} data={ishShareData(table)} /> : null}
      {table.phase !== 'write' && !masa ? (
        <button type="button" className="tk-btn tk-btn--quiet" onClick={leave}>
          Masadan kalk
        </button>
      ) : null}
      <ChatDock chat={chat} voice={voice} />
    </div>
  );
}
