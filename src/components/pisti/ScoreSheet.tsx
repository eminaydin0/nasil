import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { isPaired, leader, teamOf } from '../../lib/pisti/engine';
import { teamName, teamShort } from '../../lib/pisti/text';
import type { RoundScore, Suit, View } from '../../lib/pisti/types';
import { SuitMark } from '../dost-kazigi/PlayingCard';
import { Crown } from '../dost-kazigi/ScoreSheet';
import { play } from '../dost-kazigi/sound';
import css from '../dost-kazigi/DostKazigi.module.css';
import own from './Pisti.module.css';

const SUITS: Suit[] = ['S', 'H', 'C', 'D'];
// Kazanan için yağan takım işaretleri: [soldan %, gecikme sn, boy px, dönüş]
const RAIN = Array.from({ length: 22 }, (_, i) => [(i * 37 + 11) % 100, (i % 8) * 0.28, 16 + ((i * 7) % 18), ((i * 53) % 90) - 45]);
const LINES: [string, keyof RoundScore][] = [
  ['En çok kart', 'most'],
  ['As', 'aces'],
  ['Vale', 'jacks'],
  ['Sinek 2', 'clubTwo'],
  ['Karo 10', 'diamondTen'],
  ['Pişti', 'pisti'],
];

/** Kâğıt adisyon: her el sonunda puan dökümü, maç sonunda kazananın sunumu. Önce bakanın takımı yazılır. */
export default function ScoreSheet({ view, still, children }: { view: View; still: boolean; children: ReactNode }) {
  const { teams, history, me, target } = view;
  const count = teams.length;
  const order = teams.map((_, i) => (teamOf(me, count) + i) % count);
  const over = view.phase === 'matchEnd';
  const lead = leader(teams);
  const score = history[history.length - 1];
  const title = over ? 'Maç bitti' : `${view.round}. el bitti`;

  useEffect(() => {
    const timer = window.setTimeout(() => play(over ? 'win' : 'round'), 150);
    return () => window.clearTimeout(timer);
  }, [over]);

  if (!score) return null;
  return (
    <motion.div className={css.billWrap} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
      {over && !still ? (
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
      ) : null}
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
            <p>{isPaired(view) ? 'Kazananlar' : 'Kazanan'}</p>
            <motion.h2 className={css.winner} initial={still ? false : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 13, delay: 0.25 }}>
              {teamName(view, lead)}
            </motion.h2>
            <p>
              {history.length} elde <b>{teams[lead].total} puan</b>
              {count === 2 ? `, ${teams[1 - lead].total} puana karşı` : null}
            </p>
          </header>
        ) : (
          <header>
            <p>Pişti</p>
            <h2>{title}</h2>
            <p>
              {lead < 0 ? 'Durum eşit' : `Önde: ${teamName(view, lead)}`}. Hedef {target} puan
            </p>
          </header>
        )}

        <footer>{children}</footer>

        <table className={`${css.tally} ${own.sheet}`} data-teams={count}>
          <caption>{over ? 'El el puanlar' : 'Bu elin puanları'}</caption>
          <thead>
            <tr>
              <th scope="col">{over ? 'El' : <span className="sr-only">Kalem</span>}</th>
              {order.map((team) => (
                <th key={team} scope="col">
                  {teamShort(view, team)}
                </th>
              ))}
            </tr>
          </thead>
          {over ? (
            <tbody>
              {history.map((round, i) => (
                <tr key={i}>
                  <th scope="row">{i + 1}</th>
                  {order.map((team) => (
                    <td key={team}>{round[team].sum}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          ) : (
            <tbody>
              <tr className={own.dim}>
                <th scope="row">{count > 2 ? 'Kart sayısı' : 'Toplanan kart'}</th>
                {order.map((team) => (
                  <td key={team}>{score[team].cards}</td>
                ))}
              </tr>
              {LINES.map(([label, key]) => (
                <tr key={key}>
                  <th scope="row">{label}</th>
                  {order.map((team) => (
                    <td key={team}>{score[team][key]}</td>
                  ))}
                </tr>
              ))}
              <tr className={css.fresh}>
                <th scope="row">Bu el</th>
                {order.map((team) => (
                  <td key={team}>{score[team].sum}</td>
                ))}
              </tr>
            </tbody>
          )}
          <tfoot>
            <tr>
              <th scope="row">Toplam</th>
              {order.map((team) => (
                <td key={team} className={team === lead ? css.lead : ''}>
                  {teams[team].total}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </motion.section>
    </motion.div>
  );
}
