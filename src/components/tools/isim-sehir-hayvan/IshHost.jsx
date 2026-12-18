import { useEffect, useState } from 'react';
import { MessageCircle, Plus, Printer, QrCode, Settings2, X } from 'lucide-react';
import { ALPHABET, DEFAULT_CATEGORIES, DURATIONS, EXTRA_CATEGORIES, MAX_CATEGORIES, addCategory, leaders, playerTotal } from '../../../lib/isimSehirHayvan';
import { MAX_SEATS, closeRound, freshGame, nextLetter, sanitizeTable, seat, seatName, submit, toggleAnswer, unseat } from '../../../lib/ishGame';
import { ConfirmSheet, Confetti, RosterChips, Segment, Sheet } from '../ui/kit';
import { tint } from '../ui/tint';
import { useStored, useWakeLock } from '../ui/hooks';
import { loadRoster, rememberNames } from '../ui/roster';
import { deviceId, newRoomCode, useRoom } from '../ui/room';
import { ISH_KEY } from '../ui/saved';
import RoomInvite from '../ui/RoomInvite';
import ShareSheet from '../ui/ShareSheet';
import ScoreSheet from '../scorepad/ScoreSheet';
import { unlockAudio, useCountdown } from '../party/useCountdown';
import { AnswerSheet, CheckTable, LetterBar, RoundTable, ScoreTiles } from './IshViews';
import { useDraft } from './useDraft';
import { useWordChecks } from './useWordChecks';

const PATH = '/araclar/isim-sehir-hayvan';

/** Masayı kuran telefon: harf, süre, cevap toplama ve puan burada. */
export default function IshHost({ onPrint }) {
  const [hostId] = useState(() => `ev-${deviceId()}`);
  const [table, setTable] = useStored(ISH_KEY, (raw) => {
    const t = sanitizeTable(raw, hostId);
    if (!raw) t.players[0].name = loadRoster()[0] || '';
    return t;
  });
  const [sheet, setSheet] = useState(null);
  const [draftName, setDraftName] = useState('');
  const [values, setValues] = useDraft(table);
  const { phase, paper, players, round } = table;
  const me = players.find((p) => p.kind === 'host');

  const stop = () => setTable((t) => (t.phase === 'write' ? { ...t, phase: 'check' } : t));
  const timer = useCountdown({ onFinish: stop });
  useWakeLock(phase === 'write' || phase === 'check');
  const words = useWordChecks(table, setTable);

  const publish = (t) => ({ type: 'state', table: t, left: Math.max(0, Math.round((t.endsAt - Date.now()) / 1000)) });
  const { status, online, send } = useRoom({
    kind: 'ish',
    code: paper ? null : table.room,
    id: hostId,
    onMessage: (msg) => {
      if (typeof msg.id !== 'string') return;
      if (msg.type === 'hello') {
        setTable((t) => seat(t, { id: msg.id, name: msg.name, kind: 'remote' }));
        send(publish(table));
      }
      if (!players.some((p) => p.id === msg.id && p.kind === 'remote')) return;
      if (msg.type === 'answers' && msg.round === round) {
        setTable((t) => {
          const next = submit(t, msg.id, msg.answers);
          return msg.stop && next.phase === 'write' ? { ...next, phase: 'check' } : next;
        });
      }
      if (msg.type === 'leave') setTable((t) => unseat(t, msg.id));
    },
  });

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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tur başına bir kez
  }, [phase, round]);

  // Tur bitince kendi cevaplarını da masaya koyar
  const pending = phase === 'check' && !paper && me && !table.answers[me.id];
  useEffect(() => {
    if (pending) setTable((t) => submit(t, me.id, values));
  }, [pending, me, values, setTable]);

  const go = () => {
    unlockAudio();
    if (phase === 'lobby') rememberNames(players.filter((p) => p.kind !== 'remote').map((p) => p.name));
    window.scrollTo({ top: 0 });
    setTable(nextLetter(table, Date.now()));
  };
  const openRoom = () => {
    if (!table.room) setTable({ ...table, room: newRoomCode() });
    setSheet('invite');
  };
  const addLocal = (name) => {
    if (!name.trim()) return;
    setTable(seat(table, { id: `yerel-${Date.now()}`, name, kind: 'local' }));
    setDraftName('');
  };
  const setPaper = (next) =>
    setTable({ ...table, paper: next, players: next ? [...players.filter((p) => p.kind !== 'remote')] : players.filter((p) => p.kind !== 'local') });

  const lead = leaders(table.rounds, players);
  const ranked = players
    .map((player, i) => ({ id: player.id, name: seatName(player, i), total: playerTotal(table.rounds, player.id), color: i }))
    .sort((a, b) => b.total - a.total);
  const winners = ranked.filter((p) => lead.includes(p.id)).map((p) => p.name);

  const sheets = (
    <>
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
            setTable(closeRound(table, scores));
            setSheet(null);
          }}
        />
      ) : null}
      {sheet === 'new' ? (
        <ConfirmSheet title="Yeni oyun" text="Puanlar ve çıkan harfler silinir, masadakiler kalır." confirmText="Yeni oyun aç" onClose={() => setSheet(null)} onConfirm={() => setTable(freshGame(table))} />
      ) : null}
      {sheet === 'share' ? (
        <ShareSheet
          onClose={() => setSheet(null)}
          data={{
            tool: 'İsim Şehir Hayvan',
            path: PATH,
            heading: winners.length === 1 ? `${winners[0]} ${phase === 'over' ? 'kazandı' : 'önde'}` : 'Skor',
            sub: `${table.rounds.length} harf: ${table.rounds.map((r) => r.letter).join(' ')}`,
            rows: ranked.map((p) => ({ name: p.name, value: p.total, lead: lead.includes(p.id), color: p.color })),
          }}
        />
      ) : null}
    </>
  );

  if (phase === 'lobby') {
    return (
      <div className="tk-narrow tk-stack tk-stack--lg">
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
          <ul className="tk-players">
            {players.map((player, i) => (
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
                    onChange={(event) => setTable({ ...table, players: players.map((p) => (p.id === player.id ? { ...p, name: event.target.value } : p)) })}
                  />
                ) : (
                  <>
                    <span>{seatName(player, i)}</span>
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
          ) : (
            <button type="button" className="tk-btn" onClick={openRoom}>
              <QrCode size={18} aria-hidden />
              Arkadaşlarını çağır
            </button>
          )}
          {paper ? <RosterChips exclude={players.map((p) => p.name)} onPick={addLocal} /> : null}
        </div>
        <button type="button" className="tk-panel tk-row tk-row--between" style={{ color: 'inherit', cursor: 'pointer', textAlign: 'left' }} onClick={() => setSheet('settings')}>
          <span style={{ flex: 1 }}>
            <strong>{table.categories.join(', ')}</strong>
            <small className="tk-note" style={{ display: 'block' }}>
              Tur {table.duration} saniye
            </small>
          </span>
          <Settings2 size={19} aria-hidden />
        </button>
        <button type="button" className="tk-btn tk-btn--main tk-btn--big" onClick={() => go()}>
          Harfi çek, başla
        </button>
        <button type="button" className="tk-link" onClick={() => onPrint(table.categories)}>
          <Printer size={15} aria-hidden style={{ display: 'inline', marginRight: 4 }} />
          Boş oyun kâğıdı yazdır
        </button>
        {sheets}
      </div>
    );
  }

  if (phase === 'write') {
    return (
      <div className="tk-narrow tk-stack">
        <LetterBar letter={table.letter} left={timer.left} note={paper ? 'Herkes kâğıdına yazsın' : `${round}. harf`} />
        {paper ? (
          <button type="button" className="tk-btn tk-btn--main tk-btn--big" onClick={stop}>
            Stop! Biri bitirdi
          </button>
        ) : (
          <AnswerSheet table={table} values={values} onChange={setValues} onDone={stop} />
        )}
      </div>
    );
  }

  if (phase === 'check') {
    return (
      <div className="tk-narrow tk-stack">
        <LetterBar letter={table.letter} left={0} note={paper ? 'Süre bitti, cevapları okuyun' : 'Hakem sensin: cevaba dokun, kararı değiştir'} />
        {paper ? (
          <button type="button" className="tk-btn tk-btn--main tk-btn--big" onClick={() => setSheet('score')}>
            Puanları yaz
          </button>
        ) : (
          <>
            <CheckTable table={table} onToggle={(id, c) => setTable(toggleAnswer(table, id, c))} />
            {words.waiting ? (
              <p className="tk-note tk-note--center" role="status">
                {words.waiting} cevap kontrol ediliyor… Beklemezsen bunlar 0 sayılır; dokunarak kabul edebilirsin.
              </p>
            ) : words.offline ? (
              <p className="tk-note tk-note--center" role="status">
                Kelime kontrolüne ulaşılamadı. Harfe uyan cevaplar sayılıyor, yanlışlara dokunarak sil.
              </p>
            ) : null}
            <button type="button" className="tk-btn tk-btn--main tk-btn--big" onClick={() => setTable(closeRound(table))}>
              Puanları tabloya yaz
            </button>
          </>
        )}
        {sheets}
      </div>
    );
  }

  const over = phase === 'over';
  return (
    <div className="tk-stack" style={{ position: 'relative' }}>
      {over ? <Confetti /> : null}
      {over ? (
        <p className="tk-news" role="status">
          {winners.length ? `${winners.join(' ve ')} kazandı!` : 'Oyun bitti'}
        </p>
      ) : null}
      <ScoreTiles table={table} />
      <div className="tk-row">
        <button type="button" className="tk-btn tk-btn--main tk-btn--big" style={{ flex: '2 1 12rem' }} onClick={() => (over ? setTable(freshGame(table)) : go())}>
          {over ? 'Yeni oyun' : 'Sıradaki harf'}
        </button>
        <button type="button" className="tk-btn tk-btn--wa tk-btn--big tk-grow" onClick={() => setSheet('share')}>
          <MessageCircle size={18} aria-hidden />
          Skoru gruba at
        </button>
      </div>
      <RoundTable table={table} />
      {over ? null : (
        <div className="tk-row tk-row--center">
          {paper ? null : (
            <button type="button" className="tk-btn tk-btn--quiet" onClick={openRoom}>
              <QrCode size={17} aria-hidden />
              {table.room ? `Oda ${table.room}` : 'Arkadaşlarını çağır'}
            </button>
          )}
          <button type="button" className="tk-btn tk-btn--quiet" onClick={() => setTable({ ...table, phase: 'over' })}>
            Oyunu bitir
          </button>
          <button type="button" className="tk-btn tk-btn--quiet" onClick={() => setSheet('new')}>
            Baştan başla
          </button>
        </div>
      )}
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
