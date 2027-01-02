import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Plus, Printer, QrCode, Settings2, X } from 'lucide-react';
import { ALPHABET, DEFAULT_CATEGORIES, DURATIONS, EXTRA_CATEGORIES, MAX_CATEGORIES, addCategory } from '../../../lib/isimSehirHayvan';
import { MAX_SEATS, callStop, closeRound, endGame, setReady, startNext, startSoon, waitsReady, freshGame, nextLetter, sanitizeTable, seat, seatName, setReveal, submit, judgeAnswer, unseat } from '../../../lib/ishGame';
import { ConfirmSheet, Confetti, RosterChips, Segment, Sheet, Switch } from '../ui/kit';
import { tint } from '../ui/tint';
import { useStored, useWakeLock } from '../ui/hooks';
import { loadRoster, rememberNames } from '../ui/roster';
import { atMasa, savedGame, storeKey, useMasa, useMasaSeats } from '../ui/masa';
import { deviceId, newRoomCode, useRoom } from '../ui/room';
import { ISH_KEY } from '../ui/saved';
import RoomInvite from '../ui/RoomInvite';
import JoinByCode from '../ui/JoinByCode';
import ChatDock from '../ui/ChatDock';
import { useChat } from '../ui/useChat';
import { useVoice } from '../ui/useVoice';
import ShareSheet from '../ui/ShareSheet';
import ScoreSheet from '../scorepad/ScoreSheet';
import { unlockAudio, useCountdown } from '../party/useCountdown';
import { AnswerSheet, CheckTable, Leaderboard, LetterBar, RoundTable, StopNews, WinnerHero } from './IshViews';
import { AnswersIn, CategoryReveal, RevealNav, RoundSummary } from './IshReveal';
import { JudgeSheet } from './IshJudge';
import { ReadyPanel } from './IshReady';
import { useDraft } from './useDraft';
import { useWordChecks } from './useWordChecks';
import { ISH_PATH as PATH, ishShareData } from './shareData';
import { leaders } from '../../../lib/isimSehirHayvan';
import { trackEvent } from '../../../utils/analytics';

const track = (action, label, value) => trackEvent(action, 'isim-sehir-hayvan', label, value);

/** Masayı kuran telefon: harf, süre, cevap toplama ve puan burada. */
export default function IshHost({ onPrint, onJoin }) {
  const masa = useMasa();
  const [hostId] = useState(() => `ev-${deviceId()}`);
  const [table, setTable] = useStored(storeKey(ISH_KEY, masa), () => {
    const raw = savedGame(ISH_KEY, masa);
    const t = sanitizeTable(raw, hostId);
    if (!raw) t.players[0].name = loadRoster()[0] || '';
    return atMasa(t, masa);
  });
  const [sheet, setSheet] = useState(null);
  const [judging, setJudging] = useState(null); // hakem penceresi: { id, c }
  const [draftName, setDraftName] = useState('');
  const [values, setValues] = useDraft(table);
  const { phase, paper, players, round } = table;
  const me = players.find((p) => p.kind === 'host');

  const stop = () => setTable((t) => (t.phase === 'write' ? { ...t, phase: 'check' } : t));
  const timer = useCountdown({ onFinish: stop });
  // Bitirdim: süre yarıya iner, tur hemen kapanmaz
  const finish = (id, answers) => setTable((t) => callStop(answers ? submit(t, id, answers) : t, id, Date.now()));
  useWakeLock(phase === 'write' || phase === 'check');
  const words = useWordChecks(table, setTable);

  // Sohbet: odada telefondan katılan biri varsa açılır, cevap yazılırken yazı kilitli
  useMasaSeats(masa, players.filter((p) => p.kind === 'remote').map((p) => p.id), (id) => setTable((t) => unseat(t, id)));
  const remotes = players.some((p) => p.kind === 'remote');
  const people = Object.fromEntries(players.filter((p) => p.kind !== 'local').map((p) => [p.id, { name: seatName(p, players.indexOf(p)), color: players.indexOf(p) }]));
  const sendRef = useRef(null);
  const chat = useChat({
    me: hostId,
    people,
    enabled: !paper && Boolean(table.room) && table.chat && remotes,
    locked: phase === 'write',
    send: (message) => sendRef.current?.(message),
  });
  const voice = useVoice({ game: 'isim-sehir-hayvan', me: hostId, people, enabled: !paper && Boolean(table.room) && remotes, send: (message) => sendRef.current?.(message) });

  const publish = (t) => ({
    type: 'state',
    table: t,
    left: Math.max(0, Math.round((t.endsAt - Date.now()) / 1000)),
    // Geri sayım misafirin saatine göre kalan milisaniyeyle gider
    startIn: t.startsAt ? Math.max(0, t.startsAt - Date.now()) : 0,
  });
  const neededRef = useRef([]);
  const { status, online, send } = useRoom({
    kind: 'ish',
    code: paper ? null : table.room,
    id: hostId,
    onMessage: (msg) => {
      if (typeof msg.id !== 'string' || chat.handle(msg) || voice.handle(msg)) return;
      if (msg.type === 'hello') {
        setTable((t) => seat(t, { id: msg.id, name: msg.name, kind: 'remote' }));
        send(publish(table));
      }
      if (!players.some((p) => p.id === msg.id && p.kind === 'remote')) return;
      if (msg.type === 'answers' && msg.round === round) {
        setTable((t) => {
          const next = submit(t, msg.id, msg.answers);
          return msg.stop ? callStop(next, msg.id, Date.now()) : next;
        });
      }
      if (msg.type === 'ready' && msg.round === round) setTable((t) => setReady(t, msg.id, Boolean(msg.on), neededRef.current, Date.now()));
      if (msg.type === 'leave') setTable((t) => unseat(t, msg.id));
    },
  });

  // Tur arası hazır kontrolü: bağlı olan herkes (ve masayı kuran) hazır demeli
  const needed = players.filter((p) => p.kind !== 'remote' || online.includes(p.id)).map((p) => p.id);
  useEffect(() => {
    sendRef.current = send;
    neededRef.current = needed;
  });
  const readyMode = !paper && remotes && waitsReady(table);
  const { startsAt } = table;
  useEffect(() => {
    if (!waitsReady({ phase }) || !startsAt) return undefined;
    const timer = window.setTimeout(() => {
      window.scrollTo({ top: 0 });
      setTable((t) => {
        if (!waitsReady(t) || !t.startsAt) return t;
        if (t.phase === 'lobby') rememberNames(t.players.filter((p) => p.kind !== 'remote').map((p) => p.name));
        return startNext(t, Date.now());
      });
    }, Math.max(0, startsAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [phase, startsAt, setTable]);
  const readyPanel = readyMode ? (
    <ReadyPanel
      table={table}
      me={hostId}
      needed={needed}
      until={startsAt}
      onReady={(on) => setTable(setReady(table, hostId, on, needed, Date.now()))}
      onForce={() => {
        unlockAudio();
        setTable(startSoon(table, Date.now()));
      }}
    />
  ) : null;
  const crowd = online.length;
  useEffect(() => {
    if (status === 'open') send(publish(table));
  }, [table, status, crowd, send]);

  // Sayfa tur ortasında yenilendiyse süre kaldığı yerden sürer
  const { start: startTimer, stop: stopTimer } = timer;
  useEffect(() => {
    if (phase !== 'write') {
      stopTimer();
      return;
    }
    startTimer(Math.max(1, Math.round((table.endsAt - Date.now()) / 1000)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tur başına ve süre kısalınca bir kez
  }, [phase, round, table.endsAt]);

  // Tur bitince kendi cevaplarını da masaya koyar
  const pending = phase === 'check' && !paper && me && !table.answers[me.id];
  useEffect(() => {
    if (pending) setTable((t) => submit(t, me.id, values));
  }, [pending, me, values, setTable]);

  // Herkesin cevabı geldi ve kelimeler kontrol edildiyse sonuçlar kendiliğinden açılır
  const allIn = phase === 'check' && players.every((p) => table.answers[p.id]);
  const autoReveal = allIn && !paper && table.reveal === -1 && !words.waiting;
  useEffect(() => {
    if (!autoReveal) return undefined;
    const timer = window.setTimeout(() => setTable((t) => (t.reveal === -1 ? setReveal(t, 0) : t)), 1800);
    return () => window.clearTimeout(timer);
  }, [autoReveal, setTable]);

  const go = () => {
    unlockAudio();
    if (phase === 'lobby') rememberNames(players.filter((p) => p.kind !== 'remote').map((p) => p.name));
    window.scrollTo({ top: 0 });
    setTable(nextLetter(table, Date.now()));
  };
  const openRoom = () => {
    if (masa) {
      masa.open();
      return;
    }
    if (!table.room) {
      track('ish_room_open');
      setTable({ ...table, room: newRoomCode() });
    }
    setSheet('invite');
  };
  const addLocal = (name) => {
    if (!name.trim()) return;
    setTable(seat(table, { id: `yerel-${Date.now()}`, name, kind: 'local' }));
    setDraftName('');
  };
  const setPaper = (next) =>
    setTable({ ...table, paper: next, players: next ? [...players.filter((p) => p.kind !== 'remote')] : players.filter((p) => p.kind !== 'local') });

  const finishRound = (scores = null) => {
    track('ish_round', paper ? 'kagit' : 'telefon', players.length);
    setTable(closeRound(table, scores));
  };

  // Süre bitince klavyeyle kayan sayfa sonuçların başına döner
  useEffect(() => {
    if (phase === 'check') window.scrollTo({ top: 0 });
  }, [phase]);

  // Oyun bitişi bir kez sayılır; sayfa "bitti" ekranında yenilenince yeniden sayılmaz
  const lastPhase = useRef(phase);
  useEffect(() => {
    if (phase === 'over' && lastPhase.current !== 'over') {
      track('ish_game_over', paper ? 'kagit' : 'telefon', table.rounds.length);
      if (table.rounds.length) masa?.report({ game: 'ish', key: `ish-${Date.now()}`, players: players.map((p) => p.id), winners: leaders(table.rounds, players) });
    }
    lastPhase.current = phase;
  }, [phase, paper, table.rounds, players, masa]);

  const dock = <ChatDock chat={chat} voice={voice} />;
  const sheets = (
    <>
      {dock}
      {sheet === 'invite' && table.room ? (
        <Sheet title="Telefonundan katılsınlar" onClose={() => setSheet(null)}>
          <RoomInvite code={table.room} path={PATH} game="İsim Şehir" />
          <p className="tk-note tk-note--center" role="status">
            {status === 'open' ? `${players.filter((p) => p.kind === 'remote').length} kişi katıldı` : 'Bağlanıyor…'}
          </p>
        </Sheet>
      ) : null}
      {sheet === 'settings' ? <Settings table={table} onChange={setTable} onClose={() => setSheet(null)} onPrint={() => onPrint(table.categories)} /> : null}
      {sheet === 'score' ? (
        <ScoreSheet
          pad={{ names: players.map(seatName) }}
          title={`${table.letter} harfinin puanları`}
          onClose={() => setSheet(null)}
          onSave={(scores) => {
            finishRound(scores);
            setSheet(null);
          }}
        />
      ) : null}
      {sheet === 'new' ? (
        <ConfirmSheet title="Yeni oyun" text="Puanlar ve çıkan harfler silinir, masadakiler kalır." confirmText="Yeni oyun aç" onClose={() => setSheet(null)} onConfirm={() => setTable(freshGame(table))} />
      ) : null}
      {sheet === 'share' ? (
        <ShareSheet onClose={() => setSheet(null)} data={ishShareData(table)} />
      ) : null}
    </>
  );

  if (phase === 'lobby') {
    return (
      <div className="ish-wide ish-split">
        <div className="tk-stack tk-stack--lg">
          {remotes || masa ? null : <JoinByCode ownCode={table.room} onJoin={onJoin} />}
          <Segment
            label="Nasıl oynanacak"
            value={paper}
            onChange={setPaper}
            options={[
              { value: false, label: 'Telefondan yazalım' },
              { value: true, label: 'Kâğıda yazalım' },
            ]}
          />
          <div className="tk-stack">
            <div className="ish-sect">
              <span>Masadakiler</span>
              <b>
                {players.length}/{MAX_SEATS}
              </b>
            </div>
            <ul className="tk-players ish-roster">
              {players.map((player, i) => (
                <li key={player.id} style={tint(i)}>
                  <span className={`ish-avatar${player.kind === 'remote' && online.includes(player.id) ? ' is-online' : ''}`} aria-hidden>
                    {(seatName(player, i) || '?').slice(0, 1).toLocaleUpperCase('tr')}
                  </span>
                  {player.kind === 'host' ? (
                    <input
                      className="tk-input"
                      value={player.name}
                      maxLength={20}
                      placeholder="Adını yaz"
                      aria-label="Adın"
                      autoComplete="off"
                      onChange={(event) => setTable({ ...table, players: players.map((p) => (p.id === player.id ? { ...p, name: event.target.value } : p)) })}
                    />
                  ) : (
                    <>
                      <span>
                        {seatName(player, i)}
                        <small className="ish-roster-tag">{player.kind === 'remote' ? (online.includes(player.id) ? 'telefonda · bağlı' : 'telefonda · bağlı değil') : 'bu telefonda'}</small>
                      </span>
                      <button type="button" className="tk-iconbtn tk-iconbtn--bare" onClick={() => setTable(unseat(table, player.id))} aria-label={`${seatName(player, i)} çıkar`}>
                        <X size={18} aria-hidden />
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
            {paper ? (
              <form
                className="tk-name"
                onSubmit={(event) => {
                  event.preventDefault();
                  addLocal(draftName);
                }}
              >
                <input className="tk-input" value={draftName} maxLength={20} onChange={(event) => setDraftName(event.target.value)} placeholder="Oyuncu ekle" aria-label="Oyuncu adı" autoComplete="off" />
                <button type="submit" className="tk-iconbtn" aria-label="Ekle" disabled={!draftName.trim() || players.length >= MAX_SEATS}>
                  <Plus size={20} aria-hidden />
                </button>
              </form>
            ) : table.room ? (
              <button type="button" className="ish-room" onClick={openRoom} aria-label={`Oda kodu ${table.room}. Davet ekranını aç`}>
                <span className="ish-room-label">
                  <small>Oda kodu</small>
                  Arkadaşlarını çağır
                </span>
                <span className="ish-room-code" aria-hidden>
                  {table.room.split('').map((ch, n) => (
                    <i key={n}>{ch}</i>
                  ))}
                </span>
                <QrCode size={22} aria-hidden />
              </button>
            ) : (
              <button type="button" className="tk-btn" onClick={openRoom}>
                <QrCode size={18} aria-hidden />
                Arkadaşlarını çağır
              </button>
            )}
            {paper ? <RosterChips exclude={players.map((p) => p.name)} onPick={addLocal} /> : null}
          </div>
        </div>
        <div className="tk-stack tk-stack--lg ish-side">
          <button type="button" className="ish-rules" onClick={() => setSheet('settings')}>
            <span className="ish-sect">
              <span>Oyun</span>
              <span className="ish-rules-edit">
                <Settings2 size={16} aria-hidden />
                Değiştir
              </span>
            </span>
            <span className="ish-rules-cats">
              {table.categories.map((c) => (
                <i key={c}>{c}</i>
              ))}
            </span>
            <span className="ish-rules-meta">
              <span>
                <b>{table.duration}</b> sn tur
              </span>
              <span>
                <b>{ALPHABET.length - table.excluded.length}</b> harf
              </span>
              <span>{paper ? 'Kâğıtta, elle puan' : 'Puan otomatik'}</span>
            </span>
          </button>
          {readyMode ? (
            <ReadyPanel
              table={table}
              me={hostId}
              needed={needed}
              until={startsAt}
              list={false}
              onReady={(on) => setTable(setReady(table, hostId, on, needed, Date.now()))}
              onForce={() => {
                unlockAudio();
                setTable(startSoon(table, Date.now()));
              }}
            />
          ) : (
            <button type="button" className="tk-btn tk-btn--main tk-btn--big" onClick={() => go()}>
              Harfi çek, başla
            </button>
          )}
          <button type="button" className="tk-link" onClick={() => onPrint(table.categories)}>
            <Printer size={15} aria-hidden style={{ display: 'inline', marginRight: 4 }} />
            Boş oyun kâğıdı yazdır
          </button>
        </div>
        {sheets}
      </div>
    );
  }

  if (phase === 'write') {
    return (
      <div className="ish-play ish-write tk-stack">
        <LetterBar
          letter={table.letter}
          left={timer.left}
          total={table.duration}
          note={paper ? 'Herkes kâğıdına yazsın' : `${round}. harf`}
          count={paper ? 0 : table.categories.length}
          filled={table.categories.filter((_, i) => values[i]?.trim()).length}
          voice={voice}
        />
        <StopNews table={table} me={me?.id} />
        {paper ? (
          <button type="button" className="tk-btn tk-btn--main tk-btn--big" onClick={() => finish('kagit')}>
            {table.stopBy ? 'Herkes bitirdi, kalemler bırakılsın' : 'Stop! Biri bitirdi'}
          </button>
        ) : (
          <AnswerSheet table={table} values={values} onChange={setValues} onDone={() => finish(me.id, values)} done={table.done.includes(me?.id)} />
        )}
        {dock}
      </div>
    );
  }

  if (phase === 'check' && paper) {
    return (
      <div className="ish-play tk-narrow tk-stack">
        <LetterBar letter={table.letter} left={0} note="Süre bitti, cevapları okuyun" />
        <button type="button" className="tk-btn tk-btn--main tk-btn--big" onClick={() => setSheet('score')}>
          Puanları yaz
        </button>
        {sheets}
      </div>
    );
  }

  if (phase === 'check') {
    const step = table.reveal;
    const judge = (id, c) => setJudging({ id, c });
    return (
      <div className="ish-play ish-wide ish-check tk-stack">
        {step < 0 ? (
          <AnswersIn table={table} waiting={words.waiting} offline={words.offline} host onStart={() => setTable(setReveal(table, 0))} />
        ) : (
          <>
            {step < table.categories.length ? <CategoryReveal table={table} step={step} onJudge={judge} /> : <RoundSummary table={table} />}
            <p className="tk-note tk-note--center">
              {words.waiting
                ? `${words.waiting} cevap hâlâ kontrol ediliyor; beklemezsen 0 sayılır, “Değiştir” ile kabul edebilirsin.`
                : step < table.categories.length
                  ? 'Hakem sensin: itiraz varsa “Değiştir”e bas.'
                  : 'İtiraz varsa aşağıdan bütün cevapları açıp kararı değiştirebilirsin.'}
            </p>
            <RevealNav table={table} step={step} host onStep={(next) => setTable(setReveal(table, next))} onFinish={() => finishRound()} />
            {step >= table.categories.length ? (
              <details className="ish-all">
                <summary>Bütün cevapları gör</summary>
                <CheckTable table={table} onJudge={judge} />
              </details>
            ) : null}
          </>
        )}
        {judging ? <JudgeSheet table={table} target={judging} onJudge={(id, c, counts) => setTable((t) => judgeAnswer(t, id, c, counts))} onClose={() => setJudging(null)} /> : null}
        {sheets}
      </div>
    );
  }

  const over = phase === 'over';
  return (
    <div className="ish-play ish-wide ish-split" style={{ position: 'relative' }}>
      {over ? <Confetti /> : null}
      <div className="tk-stack ish-main">
        {over ? <WinnerHero table={table} /> : null}
        <Leaderboard table={table} me={hostId} />
        <RoundTable table={table} />
      </div>
      <div className="tk-stack ish-side">
        {readyPanel}
        <div className="tk-row">
          {readyMode ? null : (
            <button type="button" className="tk-btn tk-btn--main tk-btn--big" style={{ flex: '2 1 12rem' }} onClick={() => (over ? setTable(freshGame(table)) : go())}>
              {over ? 'Yeni oyun' : 'Sıradaki harf'}
            </button>
          )}
          <button type="button" className="tk-btn tk-btn--wa tk-btn--big tk-grow" onClick={() => setSheet('share')}>
            <MessageCircle size={18} aria-hidden />
            Gruba at
          </button>
        </div>
        {over && readyMode && !startsAt ? (
          <div className="tk-row tk-row--center">
            <button type="button" className="tk-btn tk-btn--quiet" onClick={() => setTable(freshGame(table))}>
              <Settings2 size={17} aria-hidden />
              Ayarları değiştirip yeni oyun kur
            </button>
          </div>
        ) : null}
        {over ? null : (
          <div className="tk-row tk-row--center">
            {paper ? null : (
              <button type="button" className="tk-btn tk-btn--quiet" onClick={openRoom}>
                <QrCode size={17} aria-hidden />
                {table.room ? `Oda ${table.room}` : 'Arkadaşlarını çağır'}
              </button>
            )}
            <button type="button" className="tk-btn tk-btn--quiet" onClick={() => setTable(endGame(table))}>
              Oyunu bitir
            </button>
            <button type="button" className="tk-btn tk-btn--quiet" onClick={() => setSheet('new')}>
              Baştan başla
            </button>
          </div>
        )}
      </div>
      {sheets}
    </div>
  );
}

function Settings({ table, onChange, onClose, onPrint }) {
  const [own, setOwn] = useState('');
  const { categories, excluded, duration } = table;
  const options = [...new Set([...DEFAULT_CATEGORIES, ...EXTRA_CATEGORIES, ...categories])];
  const toggleLetter = (letter) => {
    const next = excluded.includes(letter) ? excluded.filter((l) => l !== letter) : [...excluded, letter];
    if (next.length < ALPHABET.length) onChange({ ...table, excluded: next });
  };
  return (
    <Sheet
      title="Oyun ayarları"
      onClose={onClose}
      footer={
        <button type="button" className="tk-btn tk-btn--main" onClick={onClose}>
          Tamam
        </button>
      }
    >
      <div className="tk-stack tk-stack--lg">
        <div className="tk-stack">
          <span className="tk-label" style={{ margin: 0 }}>
            Başlıklar ({categories.length}/{MAX_CATEGORIES})
          </span>
          <div className="tk-chips">
            {options.map((name) => {
              const on = categories.includes(name);
              return (
                <button
                  key={name}
                  type="button"
                  className={`tk-chip${on ? ' tk-chip--on' : ''}`}
                  aria-pressed={on}
                  disabled={on ? categories.length === 1 : categories.length >= MAX_CATEGORIES}
                  onClick={() => onChange({ ...table, categories: on ? categories.filter((c) => c !== name) : addCategory(categories, name) })}
                >
                  {name}
                </button>
              );
            })}
          </div>
          <form
            className="tk-name"
            onSubmit={(event) => {
              event.preventDefault();
              onChange({ ...table, categories: addCategory(categories, own) });
              setOwn('');
            }}
          >
            <input className="tk-input" value={own} maxLength={24} onChange={(event) => setOwn(event.target.value)} placeholder="Kendi başlığını yaz" aria-label="Yeni başlık" />
            <button type="submit" className="tk-iconbtn" aria-label="Başlığı ekle" disabled={!own.trim()}>
              <Plus size={20} aria-hidden />
            </button>
          </form>
        </div>
        <div>
          <span className="tk-label">Tur süresi</span>
          <Segment label="Tur süresi" value={duration} onChange={(next) => onChange({ ...table, duration: next })} options={DURATIONS.map((n) => ({ value: n, label: `${n} sn` }))} />
        </div>
        {table.paper ? null : (
          <div>
            <Switch label="Odada sohbet ve emoji tepkileri" checked={table.chat} onChange={(next) => onChange({ ...table, chat: next })} />
            <p className="tk-note">Cevap yazarken sohbet kapalıdır; telefonda düğmeler sen bitirince geri gelir. Mesajlar hiçbir yerde saklanmaz.</p>
          </div>
        )}
        <div>
          <span className="tk-label">Çıkabilecek harfler</span>
          <div className="tk-letters">
            {ALPHABET.map((letter) => (
              <button key={letter} type="button" aria-pressed={!excluded.includes(letter)} onClick={() => toggleLetter(letter)}>
                {letter}
              </button>
            ))}
          </div>
        </div>
        <button type="button" className="tk-btn tk-btn--quiet" onClick={onPrint}>
          <Printer size={17} aria-hidden />
          Bu başlıklarla kâğıt yazdır
        </button>
        <p className="tk-note tk-note--center">
          Cevaplar sözlük ve yapay zekâyla kontrol edilir. Şehir verisi:{' '}
          <a href="https://www.geonames.org" target="_blank" rel="noopener noreferrer">
            GeoNames
          </a>{' '}
          (CC BY 4.0)
        </p>
      </div>
    </Sheet>
  );
}
