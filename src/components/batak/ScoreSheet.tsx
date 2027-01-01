import { useEffect, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { leaders, teamOf } from '../../lib/batak/engine';
import { teamName, teamShort } from '../../lib/batak/text';
import type { View } from '../../lib/batak/types';
import { Crown, Rain } from '../dost-kazigi/ScoreSheet';
import { play } from '../dost-kazigi/sound';
import css from '../dost-kazigi/DostKazigi.module.css';
import own from './Batak.module.css';

const list = new Intl.ListFormat('tr', { type: 'conjunction' });
const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** Kâğıt adisyon: tur sonunda kim tuttu kim battı, maç sonunda kazananın sunumu. Önce bakanın takımı yazılır. */
export default function ScoreSheet({ view, still, children }: { view: View; still: boolean; children: ReactNode }) {
  const { totals, history, me, mode, round, rounds, bid, declarer, calls } = view;
  const count = totals.length;
  const order = totals.map((_, i) => (teamOf(me, count) + i) % count);
  const over = view.phase === 'matchEnd';
  const best = leaders(totals);
  const score = history[history.length - 1];
  const left = rounds - round;

  useEffect(() => {
    const timer = window.setTimeout(() => play(over ? 'win' : 'round'), 150);
    return () => window.clearTimeout(timer);
  }, [over]);

  if (!score) return null;
  const buyer = declarer >= 0 ? teamOf(declarer, count) : -1;
  const title = over ? 'Maç bitti' : `${round}. tur bitti`;
  const names = best.map((team) => teamName(view, team));
  const sunk = buyer >= 0 && score[buyer].bust;
  return (
    <motion.div className={css.billWrap} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
      {over && !still ? <Rain /> : null}
      <motion.section
        className={`${css.bill} ${own.bill}`}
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
            <p>{best.length === count ? 'Berabere' : best.length > 1 || mode === 'esli' ? 'Kazananlar' : 'Kazanan'}</p>
            <motion.h2 className={`${css.winner} ${names.join().length > 9 ? own.long : ''}`} initial={still ? false : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 13, delay: 0.25 }}>
              {list.format(names)}
            </motion.h2>
            <p>
              {rounds} turda <b>{totals[best[0]]} puan</b>
            </p>
          </header>
        ) : (
          <header>
            <p>{title}</p>
            {buyer >= 0 ? (
              <>
                <h2>{teamName(view, buyer)}</h2>
                <p>
                  {bid} dedi, {score[buyer].took} el aldı
                </p>
                <motion.b className={own.verdict} data-sunk={sunk || undefined} initial={still ? false : { scale: 2.6, opacity: 0, rotate: 8 }} animate={{ scale: 1, opacity: 1, rotate: -9 }} transition={{ duration: 0.22, delay: 0.5, ease: 'easeIn' }}>
                  {sunk ? 'Battı' : 'Tuttu'}
                </motion.b>
              </>
            ) : (
              <h2>{score.some((s) => s.bust) ? `Batan: ${list.format(score.flatMap((s, team) => (s.bust ? [teamName(view, team)] : [])))}` : 'Herkes sözünü tuttu'}</h2>
            )}
          </header>
        )}

        <footer>{children}</footer>

        <table className={`${css.tally} ${own.sheet}`} data-teams={count}>
          <caption>{over ? 'Tur tur puanlar' : left === 1 ? 'Son tur kaldı' : `${left} tur kaldı`}</caption>
          <thead>
            <tr>
              <th scope="col">{over ? 'Tur' : <span className="sr-only">Kalem</span>}</th>
              {order.map((team) => (
                <th key={team} scope="col">
                  {teamShort(view, team)}
                </th>
              ))}
            </tr>
          </thead>
          {over ? (
            <tbody>
              {history.map((points, i) => (
                <tr key={i}>
                  <th scope="row">{i + 1}</th>
                  {order.map((team) => (
                    <td key={team}>{signed(points[team].points)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          ) : (
            <tbody>
              {mode === 'koz' ? (
                <tr>
                  <th scope="row">Dediği</th>
                  {order.map((team) => (
                    <td key={team}>{calls[team]}</td>
                  ))}
                </tr>
              ) : null}
              <tr>
                <th scope="row">Aldığı el</th>
                {order.map((team) => (
                  <td key={team}>{score[team].took}</td>
                ))}
              </tr>
              <tr className={css.fresh}>
                <th scope="row">Bu tur</th>
                {order.map((team) => (
                  <td key={team} data-minus={score[team].bust || undefined}>
                    {signed(score[team].points)}
                  </td>
                ))}
              </tr>
            </tbody>
          )}
          <tfoot>
            <tr>
              <th scope="row">Toplam</th>
              {order.map((team) => (
                <td key={team} className={best.includes(team) ? css.lead : ''}>
                  {totals[team] < 0 ? `−${-totals[team]}` : totals[team]}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </motion.section>
    </motion.div>
  );
}
