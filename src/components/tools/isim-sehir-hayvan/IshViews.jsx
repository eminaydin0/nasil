import { useEffect } from 'react';
import { Check, Crown, Hand, HelpCircle, LoaderCircle, X } from 'lucide-react';
import { leaders, playerTotal } from '../../../lib/isimSehirHayvan';
import { answerState, roundScores, rushSeconds, seatName } from '../../../lib/ishGame';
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

/** Biri "Stop" deyince üstte çıkan uyarı: kim bitirdi, süre ne kadar kaldı. */
export function StopNews({ table, me }) {
  const { stopBy, done, players, duration } = table;
  useEffect(() => {
    if (!stopBy || stopBy === me) return;
    playBeeps([[988, 110], [740, 110], [988, 220]]);
    vibrate([120, 60, 120]);
  }, [stopBy, me]);
  if (!stopBy) return null;
  const name = (id) => {
    const i = players.findIndex((p) => p.id === id);
    return i < 0 ? '' : seatName(players[i], i);
  };
  const finished = done.filter((id) => id !== 'kagit').map(name).filter(Boolean);
  const title =
    stopBy === 'kagit' ? 'Biri bitirdi!' : stopBy === me ? 'Bitirdin!' : `${name(stopBy)} bitirdi!`;
  return (
    <div className="ish-stop" role="status">
      <Hand size={22} aria-hidden />
      <div>
        <strong>{title}</strong>
        <span>
          Tur en çok {rushSeconds(duration)} saniyeye indi{stopBy === me ? ', diğerleri yazıyor.' : '. Acele et!'}
          {finished.length > 1 ? ` Bitirenler: ${finished.join(', ')}.` : ''}
        </span>
      </div>
    </div>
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
      {table.categories.map((category, i) => {
        const wrong = values[i]?.trim() && !letterMatches(values[i], table.letter);
        return (
          <label key={category} className={`tk-answer${values[i]?.trim() && !wrong ? ' is-filled' : ''}`}>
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

export function ScoreTiles({ table }) {
  const lead = leaders(table.rounds, table.players);
  const last = table.rounds.length ? table.rounds[table.rounds.length - 1].scores : null;
  return (
    <div className="tk-scores">
      {table.players.map((player, i) => (
        <div key={player.id} className={`tk-tile tk-score ish-score${lead.includes(player.id) ? ' tk-score--lead' : ''}`} style={{ ...tint(i), '--i': i }}>
          <span className="tk-score-name">{seatName(player, i)}</span>
          <span className="tk-score-total">{playerTotal(table.rounds, player.id)}</span>
          <span className="tk-score-sub">
            {lead.includes(player.id) ? <Crown size={16} aria-label="Önde" /> : null}
            {last ? <span className="ish-last">+{last[player.id] ?? 0} son tur</span> : null}
          </span>
        </div>
      ))}
    </div>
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
