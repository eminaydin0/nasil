import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { standings } from '../../lib/dostKazigi/engine';
import type { Suit, View } from '../../lib/dostKazigi/types';
import { SuitMark } from './PlayingCard';
import { play } from './sound';
import css from './DostKazigi.module.css';

const list = new Intl.ListFormat('tr', { type: 'conjunction' });
const SUITS: Suit[] = ['S', 'H', 'C', 'D'];
// Kazanan için yağan takım işaretleri: [soldan %, gecikme sn, boy px, dönüş]
const RAIN = Array.from({ length: 22 }, (_, i) => [(i * 37 + 11) % 100, (i % 8) * 0.28, 16 + ((i * 7) % 18), ((i * 53) % 90) - 45]);

export function Crown() {
  return (
    <svg viewBox="0 0 64 40" className={css.crown} aria-hidden>
      <path d="M6 34L3 10l14 10L32 3l15 17 14-10-3 24z" fill="#e0a526" stroke="#1e1b18" strokeWidth="2" strokeLinejoin="round" />
      <path d="M6 30h52v6H6z" fill="#b3261e" stroke="#1e1b18" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="32" cy="20" r="3.2" fill="#b3261e" stroke="#1e1b18" strokeWidth="1.4" />
    </svg>
  );
}

/** Maç sonu: kazananın üstüne yağan takım işaretleri. Bütün kart masaları kullanır. */
export const Rain = () => (
<div className={css.rain} aria-hidden>
  {RAIN.map(([x, delay, size, turn], i) => (
    <motion.span
      key={i}
      className={i % 2 ? css.rainRed : ''}
      style={{ left: `${x}%`, width: size, height: size } as CSSProperties}
      initial={{ y: '-12vh', rotate: turn, opacity: 0 }}
      animate={{ y: '105vh', rotate: turn + (i % 2 ? 220 : -220), opacity: [0, 1, 1, 0.9] }}
      transition={{ duration: 3.2 + (i % 5) * 0.35, delay, ease: 'linear', repeat: 1, repeatDelay: 0.4 }}
    >
      <SuitMark suit={SUITS[i % 4]} />
    </motion.span>
  ))}
</div>
);

/** Kâğıt adisyon: her tur sonunda çetele, maç sonunda kazananın sunumu. */
export default function ScoreSheet({ view, still, children }: { view: View; still: boolean; children: ReactNode }) {
  const { players, history, me } = view;
  const rows = standings(players);
  const name = (seat: number) => (seat === me ? 'Sen' : players[seat].name);
  const over = view.phase === 'matchEnd';
  const winners = rows.filter((r) => r.best).map((r) => name(r.seat));
  const title = over ? 'Maç bitti' : `${view.round}. tur bitti`;
  const best = Math.min(...players.map((p) => p.total));
  const left = view.maxRounds - view.round;

  useEffect(() => {
    const timer = window.setTimeout(() => play(over ? 'win' : 'round'), 150);
    return () => window.clearTimeout(timer);
  }, [over]);

  return (
    <motion.div className={css.billWrap} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
      {over && !still ? <Rain /> : null}
      <motion.section
        className={css.bill}
        role="dialog"
        aria-label={title}
        tabIndex={-1}
        ref={(el: HTMLElement | null) => el?.focus({ preventScroll: true })}
        initial={still ? false : { y: 40, rotate: -2 }}
        animate={{ y: 0, rotate: 0 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
      >
        {over ? (
          <header className={css.champ}>
            <motion.div initial={still ? false : { y: -46, rotate: -25, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 11, delay: 0.55 }}>
              <Crown />
            </motion.div>
            <p>{winners.length > 1 ? 'Kazananlar' : 'Kazanan'}</p>
            <motion.h2 className={css.winner} initial={still ? false : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 13, delay: 0.25 }}>
              {list.format(winners)}
            </motion.h2>
            <p>
              {view.maxRounds} turda yalnızca <b>{best} ceza puanı</b>
            </p>
          </header>
        ) : (
          <header>
            <p>Dost Kazığı</p>
            <h2>{title}</h2>
            <p>{left === 1 ? 'Son tur kaldı' : `${left} tur kaldı`}</p>
          </header>
        )}

        {over ? (
          <ol className={css.podium}>
            {rows.map((r, i) => (
              <motion.li key={r.seat} className={r.best ? css.first : ''} initial={still ? false : { x: -18, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.7 + i * 0.14, duration: 0.25 }}>
                <i>{1 + rows.filter((x) => x.total < r.total).length}.</i>
                <span>
                  {name(r.seat)}
                  {r.worst ? <small>Hesap sende</small> : null}
                </span>
                <b>{r.total}</b>
              </motion.li>
            ))}
          </ol>
        ) : null}

        <footer>{children}</footer>

        <table className={css.tally}>
          <caption>{over ? 'Tur tur puanlar' : 'Çetele'}</caption>
          <thead>
            <tr>
              <th scope="col">Tur</th>
              {players.map((_, seat) => (
                <th key={seat} scope="col">
                  {name(seat)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {history.map((round, i) => (
              <tr key={i} className={i === history.length - 1 && !over ? css.fresh : ''}>
                <th scope="row">{i + 1}</th>
                {round.map((points, seat) => (
                  <td key={seat}>{points}</td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Toplam</th>
              {players.map((p, seat) => (
                <td key={seat} className={p.total === best ? css.lead : ''}>
                  {p.total}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
        {over ? null : <p className={css.leader}>Önde: {list.format(winners)}</p>}
      </motion.section>
    </motion.div>
  );
}
