import { useEffect } from 'react';
import { Check, Crown, Hand, HelpCircle, LoaderCircle, X } from 'lucide-react';
import { leaders, playerTotal } from '../../../lib/isimSehirHayvan';
import { answerState, gameHighlight, roundScores, rushSeconds, seatName } from '../../../lib/ishGame';
import { STATUS, letterMatches } from '../../../lib/ishWords';
import { tint } from '../ui/tint';
import { formatClock, playBeeps, vibrate } from '../party/useCountdown';

/** Harf + süre. total verilirse altta süre çubuğu, count verilirse "4/6" doluluk sayacı. */
export function LetterBar({ letter, left, note, total, filled = 0, count = 0 }) {
  return (
    <div className={`tk-letterbar${left > 0 && left <= 10 ? ' is-urgent' : ''}`}>
      <span className="tk-tile">{letter}</span>
      <div className="ish-lb-main">
        <strong role="timer">{formatClock(left)}</strong>
        <small>{note}</small>
      </div>
      {count ? (
        <span className={`ish-lb-count${filled === count ? ' is-full' : ''}`} aria-label={`${count} boşluğun ${filled} tanesi dolu`}>
          <b>{filled}</b>/{count}
        </span>
      ) : null}
      {total ? <span className="ish-lb-time" style={{ '--p': Math.max(0, Math.min(1, left / total)) }} aria-hidden /> : null}
    </div>
  );
}

/**
 * Biri "Stop" deyince üstte çıkan uyarı: ilk bitiren, kısalan süre ve bitirenler.
 * Her yeni bitirende ekranın üstünde "Mustafa bitirdi!" diye kısa bir bildirim çıkar.
 */
export function StopNews({ table, me }) {
  const { stopBy, done, players, duration } = table;
  const latest = done[done.length - 1];
  useEffect(() => {
    if (!latest || latest === me) return;
    playBeeps(done.length === 1 ? [[988, 110], [740, 110], [988, 220]] : [[880, 90], [1175, 160]]);
    vibrate(done.length === 1 ? [120, 60, 120] : 80);
  }, [latest, me, done.length]);
  if (!stopBy) return null;
  const who = (id) => {
    const i = players.findIndex((p) => p.id === id);
    return i < 0 ? null : { id, i, name: seatName(players[i], i) };
  };
  const finished = done.map(who).filter(Boolean);
  const first = who(stopBy);
  const title = stopBy === 'kagit' ? 'Biri bitirdi!' : stopBy === me ? 'Bitirdin!' : `${first?.name || 'Biri'} bitirdi!`;
  const pop = latest && latest !== 'kagit' && latest !== me ? who(latest) : null;
  return (
    <>
      {pop ? (
        <div className="ish-finish-anchor" aria-hidden>
          <div key={pop.id} className="ish-finish-pop" style={tint(pop.i)}>
            <span className="ish-avatar">{pop.name.slice(0, 1).toLocaleUpperCase('tr')}</span>
            <b>{pop.name}</b> bitirdi!
          </div>
        </div>
      ) : null}
      <div className="ish-stop" role="status">
        <Hand size={22} aria-hidden />
        <div>
          <strong>{title}</strong>
          <span>
            Tur en çok {rushSeconds(duration)} saniyeye indi{stopBy === me ? ', diğerleri yazıyor.' : '. Acele et!'}
          </span>
          {finished.length ? (
            <ul className="ish-stop-who" aria-label="Bitirenler">
              {finished.map((f) => (
                <li key={f.id} style={tint(f.i)}>
                  <Check size={13} strokeWidth={3.5} aria-hidden />
                  {f.id === me ? 'Sen' : f.name}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </>
  );
}

/** Cevap kâğıdı: her kategoriye bir satır. Bitirdim diyenin kâğıdı kilitlenir. */
export function AnswerSheet({ table, values, onChange, onDone, done = false }) {
  const full = table.categories.every((_, i) => values[i]?.trim());
  const filled = table.categories.filter((_, i) => values[i]?.trim()).length;
  return (
    <form
      className="tk-stack"
      onSubmit={(event) => {
        event.preventDefault();
        const inputs = [...event.currentTarget.querySelectorAll('input')];
        const empty = inputs.find((input) => !input.value.trim());
        if (empty) empty.focus();
        else if (!done) onDone();
      }}
    >
      <div className={`ish-paper${done ? ' is-done' : ''}`}>
        {table.categories.map((category, i) => {
          const wrong = values[i]?.trim() && !letterMatches(values[i], table.letter);
          return (
            <label key={category} className={`tk-answer ish-line${values[i]?.trim() && !wrong ? ' is-filled' : ''}${wrong ? ' is-wrong' : ''}`}>
              <span>{category}</span>
              <input
                className="tk-input"
                value={values[i] || ''}
                maxLength={40}
                placeholder={`${table.letter}…`}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint={i === table.categories.length - 1 ? 'done' : 'next'}
                aria-invalid={Boolean(wrong)}
                readOnly={done}
                onChange={(event) => onChange(table.categories.map((_, n) => (n === i ? event.target.value : values[n] || '')))}
              />
              {wrong ? <small className="tk-note tk-note--bad">{table.letter} ile başlamıyor</small> : null}
            </label>
          );
        })}
      </div>
      {done ? (
        <p className="tk-note tk-note--center">Kâğıdın teslim edildi. Süre bitince sonuçlar açılır.</p>
      ) : (
        <button type="submit" className={`tk-btn tk-btn--big${full ? ' tk-btn--main' : ''}`}>
          {full ? 'Stop! Bitirdim' : `Sonraki boşluk · ${filled}/${table.categories.length}`}
        </button>
      )}
    </form>
  );
}

const VERDICT = {
  [STATUS.valid]: { icon: Check, tone: 'ok', label: 'Geçerli' },
  [STATUS.invalid]: { icon: X, tone: 'bad', label: 'Geçersiz' },
  [STATUS.review]: { icon: HelpCircle, tone: 'ask', label: 'Hakem kararı' },
  [STATUS.checking]: { icon: LoaderCircle, tone: 'wait', label: 'Kontrol ediliyor' },
};

/** Cevabın altındaki küçük karar satırı: neden geçti / geçmedi. */
export function Verdict({ state }) {
  if (state.manual) {
    return <small className={`tk-why tk-why--${state.counts ? 'ok' : 'bad'}`}>{state.counts ? 'Hakem kabul etti' : 'Hakem sildi'}</small>;
  }
  const check = state.check;
  if (!check) return null;
  const { icon: Icon, tone, label } = VERDICT[check.s];
  const text = check.s === STATUS.valid && check.c ? check.c : check.r || label;
  return (
    <small className={`tk-why tk-why--${tone}`}>
      <Icon size={13} aria-hidden className={check.s === STATUS.checking ? 'tk-spin' : undefined} />
      <span>{text}</span>
    </small>
  );
}

/** Cevapların karşılaştırması. onToggle yalnızca masayı kuranda (hakem) vardır. */
export function CheckTable({ table, onToggle }) {
  const scores = roundScores(table);
  return (
    <div className="tk-stack">
      <p className="tk-note tk-note--center">
        Farklı cevap 10, aynı cevap 5. Aynı yazanların kaybettiği 5'ler farklı yazana, boş ya da yanlış bırakanın 10'u doğru yazanlara bölünür.
      </p>
      {table.categories.map((category, c) => (
        <section key={category} className="tk-panel">
          <p className="tk-label">{category}</p>
          <ul className="tk-check">
            {table.players.map((player, i) => {
              const answer = table.answers[player.id]?.[c];
              const state = answerState(table, player.id, c);
              const out = answer && !state.counts ? 'is-out' : undefined;
              return (
                <li key={player.id} style={tint(i)}>
                  <span className="tk-dot" aria-hidden />
                  <small>{seatName(player, i)}</small>
                  {answer && onToggle ? (
                    <button
                      type="button"
                      className={out}
                      onClick={() => onToggle(player.id, c)}
                      aria-pressed={state.counts}
                      aria-label={`${answer}: ${state.counts ? 'sayılıyor, silmek için dokun' : 'sayılmıyor, kabul etmek için dokun'}`}
                    >
                      <span className="tk-said">{answer}</span>
                      <Verdict state={state} />
                    </button>
                  ) : (
                    <span>
                      <span className={`tk-said ${out || ''}`}>{answer || '·'}</span>
                      {answer ? <Verdict state={state} /> : null}
                    </span>
                  )}
                  <span className="tk-mini">{scores[player.id].points[c]}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

const initial = (name) => (name || '?').trim().slice(0, 1).toLocaleUpperCase('tr') || '?';

/** Puan sıralaması: önde olan üstte, son turda kazandığı yanında. */
export function Leaderboard({ table, me }) {
  const { players, rounds } = table;
  const lead = leaders(rounds, players);
  const last = rounds.length ? rounds[rounds.length - 1].scores : null;
  const rows = players
    .map((player, i) => ({ player, i, total: playerTotal(rounds, player.id), gain: last ? last[player.id] ?? 0 : null }))
    .sort((a, b) => b.total - a.total);
  const top = Math.max(1, rows[0]?.total || 0);
  return (
    <ol className="ish-board" aria-label="Puan sıralaması">
      {rows.map(({ player, i, total, gain }, order) => {
        const rank = 1 + rows.filter((r) => r.total > total).length;
        const first = rounds.length > 0 && lead.includes(player.id);
        return (
          <li key={player.id} className={`ish-board-row${first ? ' is-lead' : ''}`} style={{ ...tint(i), '--i': order, '--w': total / top }}>
            <span className="ish-board-rank" aria-label={`${rank}. sıra`}>
              {first ? <Crown size={17} strokeWidth={2.4} aria-hidden /> : rank}
            </span>
            <span className="ish-avatar" aria-hidden>
              {initial(seatName(player, i))}
            </span>
            <span className="ish-board-who">
              <span className="ish-board-name">
                {seatName(player, i)}
                {player.id === me ? <small> · sen</small> : null}
              </span>
              <span className="ish-board-bar" aria-hidden>
                <i />
              </span>
            </span>
            {gain !== null ? <span className="ish-board-gain">+{gain}</span> : null}
            <strong className="ish-board-total">{total}</strong>
          </li>
        );
      })}
    </ol>
  );
}

/** Oyun sonu: kazananın sahnesi. */
export function WinnerHero({ table }) {
  const { players, rounds } = table;
  const lead = leaders(rounds, players);
  const names = players.filter((p) => lead.includes(p.id)).map((p) => seatName(p, players.indexOf(p)));
  const first = players.findIndex((p) => p.id === lead[0]);
  const total = lead.length ? playerTotal(rounds, lead[0]) : 0;
  const best = gameHighlight(rounds);
  return (
    <section className="ish-win" role="status" style={first >= 0 ? tint(first) : undefined}>
      <span className="ish-win-rays" aria-hidden />
      <Crown className="ish-win-crown" size={34} strokeWidth={2.2} aria-hidden />
      <small>{names.length > 1 ? 'Berabere bitti' : names.length ? 'Kazanan' : 'Oyun bitti'}</small>
      {names.length ? <h2>{names.join(' & ')}</h2> : null}
      {names.length ? (
        <span className="ish-win-meta">
          <b>{total}</b> puan · {rounds.length} harf
        </span>
      ) : null}
      {best ? (
        <div className="ish-win-best">
          <small>
            <span aria-hidden>😂</span> Gecenin cevabı
          </small>
          <strong>“{best.answer}”</strong>
          <span>
            {best.who} · {best.cat} · {best.n} kişi güldü
          </span>
        </div>
      ) : null}
    </section>
  );
}

export function RoundTable({ table }) {
  if (!table.rounds.length) return null;
  return (
    <div className="tk-table-wrap">
      <table className="tk-table">
        <thead>
          <tr>
            <th scope="col">Harf</th>
            {table.players.map((player, i) => (
              <th scope="col" key={player.id}>
                {seatName(player, i)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rounds.map((round, r) => (
            <tr key={r} style={{ cursor: 'default' }}>
              <th scope="row">{round.letter}</th>
              {table.players.map((player) => (
                <td key={player.id}>{round.scores[player.id] ?? '·'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
