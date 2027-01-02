import { ledger } from '../../lib/masa';
import css from './Masa.module.css';

/** Elle atılmış çetele: her beş çizgiden biri öbürlerini keser. Yirmiden sonrası yalnız sayıyla yazılır. */
function Tally({ count }) {
  const shown = Math.min(count, 20);
  return (
    <span className={css.tally} aria-hidden>
      {Array.from({ length: Math.ceil(shown / 5) }, (_, g) => {
        const n = Math.min(5, shown - g * 5);
        return (
          <svg key={g} viewBox="0 0 34 26">
            {Array.from({ length: Math.min(n, 4) }, (_, i) => (
              <path key={i} d={`M${5 + i * 7} ${3 + (i % 2)}q${i % 2 ? 1.5 : -1.5} 10 0 ${20 - (i % 3)}`} />
            ))}
            {n === 5 ? <path d="M1 20Q16 14 33 5" /> : null}
          </svg>
        );
      })}
    </span>
  );
}

/** Masanın defteri: kim kaç oyun kazandı. */
export default function Defter({ masa, me, limit = 8 }) {
  const rows = ledger(masa);
  const any = masa.log.length > 0;
  return (
    <section className={css.defter} aria-label="Masanın defteri">
      <h2>Defter</h2>
      {any ? (
        <ol>
          {rows.slice(0, limit).map((row) => (
            <li key={row.id} title={`${row.played} oyunda ${row.wins} kez kazandı`}>
              <span>{row.id === me ? 'Sen' : row.name}</span>
              <Tally count={row.wins} />
              <b>{row.wins}</b>
            </li>
          ))}
        </ol>
      ) : (
        <p>Henüz boş. İlk oyunu kazanan buraya yazılır.</p>
      )}
    </section>
  );
}
