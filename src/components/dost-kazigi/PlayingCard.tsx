import type { CSSProperties, ReactNode } from 'react';
import type { Card, Suit } from '../../lib/dostKazigi/types';
import { cardLabel, cardName, rankLabel } from '../../lib/dostKazigi/text';
import css from './DostKazigi.module.css';

const SUIT_PATHS: Record<Suit, string> = {
  S: 'M12 2C9 7 3 10 3 15a4.5 4.5 0 0 0 7.6 3.2C10.4 20 9.7 21 8.5 22h7c-1.2-1-1.9-2-2.1-3.8A4.5 4.5 0 0 0 21 15c0-5-6-8-9-13z',
  H: 'M12 21C7 16.5 2.5 13 2.5 8.3A4.8 4.8 0 0 1 12 6.7a4.8 4.8 0 0 1 9.5 1.6C21.5 13 17 16.5 12 21z',
  D: 'M12 2l7.5 10L12 22 4.5 12z',
  C: 'M12 2a4.3 4.3 0 0 0-3.7 6.5A4.4 4.4 0 1 0 10.8 16.3C10.7 19 9.9 20.8 8.5 22h7c-1.4-1.2-2.2-3-2.3-5.7a4.4 4.4 0 1 0 2.5-7.8A4.3 4.3 0 0 0 12 2z',
};
export const SuitMark = ({ suit }: { suit: Suit }) => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path d={SUIT_PATHS[suit]} fill="currentColor" />
  </svg>
);

/* Kart resmi 100 x 140 birimlik bir SVG'dir; köşe yazıları HTML'dir ki küçük kartta da okunsun. */
const INK = '#1e1b18';
const RED = '#b3261e';
const NAVY = '#1f3a6e';
const GOLD = '#e0a526';
const SKIN = '#f0cfa8';
const HAIR = '#5a3a20';
const STEEL = '#c9ced2';

/** (x, y) merkezli takım işareti; flip: kartın alt yarısındaki ters duran işaret. */
function Pip({ suit, x, y, size, flip = false }: { suit: Suit; x: number; y: number; size: number; flip?: boolean }) {
  const k = size / 24;
  return <path d={SUIT_PATHS[suit]} fill="currentColor" transform={`${flip ? `rotate(180 ${x} ${y}) ` : ''}translate(${x - size / 2} ${y - size / 2}) scale(${k})`} />;
}

// Gerçek iskambildeki diziliş: [sütun, satır]. Sütun: 0 sol, 1 orta, 2 sağ
const X = [33, 50, 67];
const SIDES = (rows: number[]): [number, number][] => rows.flatMap((y) => [[0, y], [2, y]] as [number, number][]);
const LAYOUT: Record<number, [number, number][]> = {
  2: [[1, 24], [1, 116]],
  3: [[1, 24], [1, 70], [1, 116]],
  4: SIDES([24, 116]),
  5: [...SIDES([24, 116]), [1, 70]],
  6: SIDES([24, 70, 116]),
  7: [...SIDES([24, 70, 116]), [1, 47]],
  8: [...SIDES([24, 70, 116]), [1, 47], [1, 93]],
  9: [...SIDES([24, 55, 85, 116]), [1, 70]],
  10: [...SIDES([24, 55, 85, 116]), [1, 39.5], [1, 100.5]],
};

function Pips({ card }: { card: Card }) {
  if (card.rank === 1) {
    return (
      <>
        <circle cx="50" cy="70" r="31" fill="none" stroke="currentColor" strokeWidth="0.9" />
        <circle cx="50" cy="70" r="28" fill="none" stroke="currentColor" strokeWidth="2.2" strokeDasharray="0.8 3.6" strokeLinecap="round" />
        <Pip suit={card.suit} x={50} y={70} size={38} />
      </>
    );
  }
  return (
    <>
      {LAYOUT[card.rank].map(([col, y]) => (
        <Pip key={`${col}-${y}`} suit={card.suit} x={X[col]} y={y} size={card.rank > 8 ? 15 : 17} flip={y > 70} />
      ))}
    </>
  );
}

const line = { fill: 'none', stroke: INK, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/** Figürün üst yarısı; alt yarı aynısının ters çevrilmişidir. */
function Figure({ rank, robe, trim }: { rank: number; robe: string; trim: string }) {
  let hair: ReactNode;
  let hat: ReactNode;
  let prop: ReactNode;
  if (rank === 13) {
    hair = <path d="M42.5 28q-2 9 1 15h4V28zM57.5 28q2 9-1 15h-4V28z" fill={HAIR} />;
    hat = (
      <>
        <path d="M41 23.5l1.2-11 4.3 5.5L50 10l3.5 8 4.3-5.5 1.2 11z" fill={GOLD} stroke={INK} strokeWidth="0.8" strokeLinejoin="round" />
        <path d="M41 20.5h18v3.4H41z" fill={trim} stroke={INK} strokeWidth="0.7" />
        <circle cx="50" cy="15.5" r="1.5" fill={RED} />
        <circle cx="50" cy="8.6" r="1.4" fill={GOLD} stroke={INK} strokeWidth="0.6" />
      </>
    );
    prop = (
      <>
        <path d="M71.5 17l1.7 4v36h-3.4V21z" fill={STEEL} stroke={INK} strokeWidth="0.7" strokeLinejoin="round" />
        <path d="M67 57h9v2.6h-9zM70.2 59.6h2.6V66h-2.6z" fill={GOLD} stroke={INK} strokeWidth="0.6" />
      </>
    );
  } else if (rank === 12) {
    hair = <path d="M42 30q-.5-11 8-11t8 11q3 9 0 17h-5V30h-6v17h-5q-3-8 0-17z" fill={HAIR} />;
    hat = (
      <>
        <path d="M43 22l.8-7 3.2 3.4 3-5.4 3 5.4 3.2-3.4.8 7z" fill={GOLD} stroke={INK} strokeWidth="0.8" strokeLinejoin="round" />
        <circle cx="50" cy="18.6" r="1.2" fill={trim} />
      </>
    );
    prop = (
      <>
        <path d="M31.5 37v26M31.5 50q-4-1-5-5M31.5 55q4-1 5-5" {...line} strokeWidth="1" />
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx="31.5" cy="28.4" rx="2.5" ry="3.6" fill={RED} stroke={INK} strokeWidth="0.5" transform={`rotate(${a} 31.5 32.5)`} />
        ))}
        <circle cx="31.5" cy="32.5" r="2" fill={GOLD} stroke={INK} strokeWidth="0.5" />
      </>
    );
  } else {
    hair = <path d="M42 27v10q2 4 4.5 4V27zM58 27v10q-2 4-4.5 4V27z" fill={HAIR} />;
    hat = (
      <>
        <path d="M59 19q7-9 12-5-6 1-9 9z" fill={RED} stroke={INK} strokeWidth="0.7" strokeLinejoin="round" />
        <path d="M41 25q0-9 9-9t9 9z" fill={trim} stroke={INK} strokeWidth="0.8" />
        <path d="M39.5 24.2h21v2.6h-21z" fill={GOLD} stroke={INK} strokeWidth="0.7" />
      </>
    );
    prop = (
      <>
        <path d="M30.5 22V66" stroke="#7a5a3a" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M30.5 12l3 6-3 5-3-5zM30.5 22q8-1 8 6-4-2-8-1zM30.5 22q-6 1-6 5 3-1 6 0z" fill={STEEL} stroke={INK} strokeWidth="0.7" strokeLinejoin="round" />
      </>
    );
  }
  return (
    <g>
      {/* kaftan */}
      <path d="M23 70V58q4-12 19-14h16q15 2 19 14v12z" fill={robe} stroke={INK} strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M41 44.3l9 25.7 9-25.7z" fill={GOLD} stroke={INK} strokeWidth="0.7" strokeLinejoin="round" />
      <path d="M50 49l2.2 4-2.2 4-2.2-4zM50 59l1.7 3.2-1.7 3.2-1.7-3.2z" fill={trim} />
      <path d="M24 62.5h19.5M56.5 62.5H76" stroke={GOLD} strokeWidth="2.6" />
      <path d="M31 51.5l2.6 3.6-2.6 3.6-2.6-3.6zM69 51.5l2.6 3.6-2.6 3.6-2.6-3.6z" fill={GOLD} />
      {rank === 13 ? (
        <>
          <path d="M38.5 45.5q11.5 7 23 0l-2-5.5q-9.5 4.5-19 0z" fill="#fbf6e9" stroke={INK} strokeWidth="0.7" strokeLinejoin="round" />
          <path d="M43.5 44.6v1.6M50 46v1.6M56.5 44.6v1.6" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
        </>
      ) : (
        <path d="M39.5 45.5q10.5 6 21 0l-2-5q-8.5 4-17 0z" fill={trim} stroke={INK} strokeWidth="0.7" strokeLinejoin="round" />
      )}
      {prop}
      {hair}
      <path d="M46.5 36h7v7q-3.5 2-7 0z" fill={SKIN} stroke={INK} strokeWidth="0.6" />
      <ellipse cx="50" cy="30.5" rx="7.4" ry="8.8" fill={SKIN} stroke={INK} strokeWidth="0.8" />
      {rank === 13 ? <path d="M43 32q.4 10 7 11.5 6.6-1.5 7-11.5-3 3.6-7 3.6t-7-3.6z" fill="#efe7d6" stroke={INK} strokeWidth="0.7" strokeLinejoin="round" /> : null}
      <path d="M45.8 28.6q1.4-1 2.8 0M51.4 28.6q1.4-1 2.8 0" {...line} strokeWidth="0.9" />
      <circle cx="47.2" cy="30.3" r="0.9" fill={INK} />
      <circle cx="52.8" cy="30.3" r="0.9" fill={INK} />
      <path d="M50 30.5v3h-1.2" {...line} strokeWidth="0.7" />
      <path d="M48.2 36q1.8 1 3.6 0" fill="none" stroke={RED} strokeWidth="1" strokeLinecap="round" />
      {hat}
    </g>
  );
}

function Court({ card }: { card: Card }) {
  const red = card.suit === 'H' || card.suit === 'D';
  const figure = <Figure rank={card.rank} robe={red ? RED : NAVY} trim={red ? NAVY : RED} />;
  return (
    <g transform="translate(50 0) scale(0.86 1) translate(-50 0)">
      <rect x="22" y="13" width="56" height="114" rx="3" fill="#fbf6e9" />
      {figure}
      <g transform="rotate(180 50 70)">{figure}</g>
      <path d="M23 67.5h54v5H23z" fill={GOLD} stroke={INK} strokeWidth="0.6" />
      <path d="M27 70h46" stroke={red ? NAVY : RED} strokeWidth="1.6" strokeDasharray="1.6 3" />
      <Pip suit={card.suit} x={72} y={21} size={10} />
      <Pip suit={card.suit} x={28} y={119} size={10} flip />
      <rect x="22" y="13" width="56" height="114" rx="3" fill="none" stroke={INK} strokeWidth="1" />
    </g>
  );
}

type FaceProps = { card: Card; className?: string; style?: CSSProperties; hidden?: boolean; plain?: boolean };

/** Açık kart: yazı ve SVG, görsel dosyası yok. hidden: yanındaki düğme adı zaten okuyorsa. plain: ceza puanı yazılmaz (Pişti). */
export function CardFace({ card, className = '', style, hidden = false, plain = false }: FaceProps) {
  const red = card.suit === 'H' || card.suit === 'D';
  const corner = (
    <>
      <b data-wide={card.rank === 10 || undefined}>{rankLabel(card)}</b>
      <SuitMark suit={card.suit} />
    </>
  );
  return (
    <span className={`${css.card} ${red ? css.red : ''} ${className}`} style={style} data-card={card.id} {...(hidden ? { 'aria-hidden': true } : { role: 'img', 'aria-label': plain ? cardName(card) : cardLabel(card) })}>
      <svg className={css.art} viewBox="0 0 100 140" aria-hidden>
        {card.rank > 10 ? <Court card={card} /> : <Pips card={card} />}
      </svg>
      <span className={css.corner} aria-hidden>{corner}</span>
      <span className={`${css.corner} ${css.cornerEnd}`} aria-hidden>{corner}</span>
      {!plain && (card.rank === 3 || card.rank === 11) ? <i className={css.penalty} aria-hidden>{card.rank === 3 ? 30 : 20}</i> : null}
    </span>
  );
}

export const CardBack = ({ className = '' }: { className?: string }) => <span className={`${css.card} ${css.back} ${className}`} aria-hidden />;
