import { Crown } from 'lucide-react';
import { leaders, playerTotal } from '../../../lib/isimSehirHayvan';
import { rejectKey, roundScores, seatName, startsWith } from '../../../lib/ishGame';
import { tint } from '../ui/tint';
import { formatClock } from '../party/useCountdown';

export function LetterBar({ letter, left, note }) {
  return (
    <div className={`tk-letterbar${left > 0 && left <= 10 ? ' is-urgent' : ''}`}>
      <span className="tk-tile">{letter}</span>
      <div>
        <strong role="timer">{formatClock(left)}</strong>
        <small>{note}</small>
      </div>
    </div>
  );
}

/** Cevap kâğıdı: her kategoriye bir satır. */
export function AnswerSheet({ table, values, onChange, onDone }) {
  const full = table.categories.every((_, i) => values[i]?.trim());
  return (
    <form
      className="tk-stack"
      onSubmit={(event) => {
        event.preventDefault();
        const inputs = [...event.currentTarget.querySelectorAll('input')];
        const empty = inputs.find((input) => !input.value.trim());
        if (empty) empty.focus();
        else onDone();
      }}
    >
      {table.categories.map((category, i) => {
        const wrong = values[i]?.trim() && !startsWith(values[i], table.letter);
        return (
          <label key={category} className="tk-answer">
            <span>{category}</span>
            <input
              className="tk-input"
              value={values[i] || ''}
              maxLength={40}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint={i === table.categories.length - 1 ? 'done' : 'next'}
              aria-invalid={Boolean(wrong)}
              onChange={(event) => onChange(table.categories.map((_, n) => (n === i ? event.target.value : values[n] || '')))}
            />
            {wrong ? <small className="tk-note tk-note--bad">{table.letter} ile başlamıyor</small> : null}
          </label>
        );
      })}
      <button type="submit" className={`tk-btn tk-btn--big${full ? ' tk-btn--main' : ''}`}>
        {full ? 'Stop! Bitirdim' : 'Sonraki boşluk'}
      </button>
    </form>
  );
}

/** Cevapların karşılaştırması. onReject yalnızca masayı kuranda vardır. */
export function CheckTable({ table, onReject }) {
  const scores = roundScores(table);
  return (
    <div className="tk-stack">
      {table.categories.map((category, c) => (
        <section key={category} className="tk-panel">
          <p className="tk-label">{category}</p>
          <ul className="tk-check">
            {table.players.map((player, i) => {
              const answer = table.answers[player.id]?.[c];
              const rejected = table.rejected.includes(rejectKey(player.id, c));
              return (
                <li key={player.id} style={tint(i)}>
                  <span className="tk-dot" aria-hidden />
                  <small>{seatName(player, i)}</small>
                  {answer && onReject ? (
                    <button type="button" className={rejected ? 'is-out' : undefined} onClick={() => onReject(player.id, c)} aria-pressed={rejected}>
                      {answer}
                    </button>
                  ) : (
                    <span className={rejected ? 'is-out' : undefined}>{answer || '·'}</span>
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
  return (
    <div className="tk-scores">
      {table.players.map((player, i) => (
        <div key={player.id} className={`tk-tile tk-score${lead.includes(player.id) ? ' tk-score--lead' : ''}`} style={tint(i)}>
          <span className="tk-score-name">{seatName(player, i)}</span>
          <span className="tk-score-total">{playerTotal(table.rounds, player.id)}</span>
          <span className="tk-score-sub">{lead.includes(player.id) ? <Crown size={16} aria-label="Önde" /> : null}</span>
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
