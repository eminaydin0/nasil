import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { Chess, Move } from 'chess.js';
import { NAMES } from '../../lib/satranc/teach';
import type { Color, PieceSymbol, Square } from '../../lib/satranc/types';
import PieceIcon from './PieceIcon';
import css from './Satranc.module.css';
import { play } from './sound';

export type Mark = { square: Square; kind: string };
type Hit = { piece: Square | null; ground: Square | null };
type Handlers = { tap: (hit: Hit) => void; drag: (square: Square, probe: boolean) => boolean; drop: (from: Square, to: Square) => boolean };
type Props = { fen: string; chess: Chess; history: Move[]; side: Color; marks: Mark[]; themeId: string; still: boolean; loser: Color | null; handlers: Handlers };
type Piece = { id: string; type: PieceSymbol; color: Color; square: Square };

const FILES = 'abcdefgh';
/** Dizilişteki taşlar. Kimlik renk + tür + sıra: menüde mod değişince ortak taşlar yeni yerine kayar. */
function setup(fen: string): Piece[] {
  const count: Record<string, number> = {};
  const out: Piece[] = [];
  fen.split(' ')[0].split('/').forEach((row, r) => {
    let f = 0;
    for (const c of row) {
      if (c >= '1' && c <= '8') f += Number(c);
      else {
        count[c] = (count[c] ?? 0) + 1;
        out.push({ id: `${c}${count[c]}`, type: c.toLowerCase() as PieceSymbol, color: c === c.toLowerCase() ? 'b' : 'w', square: `${FILES[f]}${8 - r}` as Square });
        f += 1;
      }
    }
  });
  return out;
}
const ROOKS: Record<string, [string, string]> = { g1: ['h1', 'f1'], c1: ['a1', 'd1'], g8: ['h8', 'f8'], c8: ['a8', 'd8'] };

/** Her taşın kimliği oyun boyunca aynıdır: yer değişince kayar, geri alınca geri kayar. */
function follow(history: Move[], fen: string) {
  const on = new Map<string, Piece>(setup(fen).map((p) => [p.square, p]));
  let taken: Piece | null = null;
  for (const m of history) {
    const victim = m.captured ? (m.isEnPassant() ? m.to[0] + m.from[1] : m.to) : null;
    taken = (victim && on.get(victim)) || null;
    if (victim) on.delete(victim);
    const step = (from: string, to: string, type?: PieceSymbol) => {
      const piece = on.get(from)!;
      on.delete(from);
      on.set(to, { ...piece, square: to as Square, type: type ?? piece.type });
    };
    step(m.from, m.to, m.promotion);
    if (m.isKingsideCastle() || m.isQueensideCastle()) step(...ROOKS[m.to]);
  }
  // Sıra sabit kalmalı: öğeler yer değiştirirse kayma bozulur
  return { pieces: [...on.values()].sort((a, b) => (a.id < b.id ? -1 : 1)), taken };
}

/** Düz tahta. Kareler gerçek düğmedir (klavye, ekran okuyucu); taşlar üstlerinde kayan simgelerdir. */
export default function Board2D({ fen, chess, history, side, marks, themeId, still, loser, handlers }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number; from: Square; id: number; moved: boolean } | null>(null);
  const skipClick = useRef(false);
  const [held, setHeld] = useState<{ square: Square; x: number; y: number } | null>(null);
  const { pieces, taken } = useMemo(() => follow(history, fen), [history, fen]);
  const last = history[history.length - 1];

  const count = useRef(history.length);
  useEffect(() => {
    const grew = history.length > count.current;
    count.current = history.length;
    if (grew) play(last?.captured ? 'take' : 'land');
  }, [history, last]);
  useEffect(() => {
    if (!loser) return undefined;
    const timer = window.setTimeout(() => play('fall'), still ? 0 : 950);
    return () => window.clearTimeout(timer);
  }, [loser, still]);

  const spot = (square: string) => {
    const f = FILES.indexOf(square[0]);
    const r = Number(square[1]) - 1;
    return side === 'w' ? [f, 7 - r] : [7 - f, r];
  };
  /** Ekrandaki nokta → tahtanın içindeki yer (kare biriminde) */
  const locate = (event: PointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    const x = ((event.clientX - b.left) / b.width) * 8;
    const y = ((event.clientY - b.top) / b.height) * 8;
    const [c, r] = [Math.floor(x), Math.floor(y)];
    const inside = c >= 0 && c < 8 && r >= 0 && r < 8;
    return { x, y, square: inside ? ((side === 'w' ? FILES[c] + (8 - r) : FILES[7 - c] + (r + 1)) as Square) : null };
  };
  const down = (event: PointerEvent) => {
    skipClick.current = false;
    const { square } = locate(event);
    if (event.isPrimary && !event.button && square && handlers.drag(square, true)) press.current = { x: event.clientX, y: event.clientY, from: square, id: event.pointerId, moved: false };
  };
  const move = (event: PointerEvent) => {
    const p = press.current;
    if (!p || event.pointerId !== p.id) return;
    if (!p.moved) {
      if (Math.hypot(event.clientX - p.x, event.clientY - p.y) < 6) return;
      p.moved = true;
      box.current!.setPointerCapture(p.id);
      handlers.drag(p.from, false);
    }
    const { x, y } = locate(event);
    setHeld({ square: p.from, x: x - 0.5, y: y - 0.5 });
  };
  const up = (event: PointerEvent) => {
    const p = press.current;
    press.current = null;
    if (!p?.moved) return;
    skipClick.current = true;
    setHeld(null);
    const { square } = locate(event);
    if (event.type === 'pointerup' && square) handlers.drop(p.from, square);
  };

  const rows = side === 'w' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const files = side === 'w' ? [...FILES] : [...FILES].reverse();
  const picked = marks.find((m) => m.kind === 'from')?.square;
  const place = ([x, y]: number[]) => ({ transform: `translate(${x * 100}%, ${y * 100}%)` });
  return (
    <div className={`${css.flat} ${css[`flat_${themeId}`] ?? ''}`} role="group" aria-label="Satranç tahtası">
      <div className={css.cells} ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {rows.flatMap((row, r) =>
          files.map((file, f) => {
            const square = `${file}${row}` as Square;
            const piece = chess.get(square);
            const kinds = marks.filter((m) => m.square === square).map((m) => m.kind);
            return (
              <button
                key={square}
                type="button"
                className={`${css.cell} ${(r + f) % 2 ? css.darkCell : ''} ${kinds.map((kind) => css[`m_${kind}`]).join(' ')}`}
                onClick={() => (skipClick.current ? undefined : handlers.tap({ piece: square, ground: square }))}
                aria-label={`${square}${piece ? `, ${piece.color === 'w' ? 'beyaz' : 'siyah'} ${NAMES[piece.type]}` : ''}${kinds.some((k) => ['dot', 'take', 'risk'].includes(k)) && picked ? ', buraya oynanabilir' : ''}`}
              >
                {f === 0 ? <i>{row}</i> : null}
                {r === 7 ? <b>{file}</b> : null}
              </button>
            );
          })
        )}
      </div>
      <div className={css.pieces} aria-hidden>
        {taken && last && !still ? (
          <span key={`${taken.id}-${history.length}`} className={`${css.piece} ${css.gone}`} style={place(spot(taken.square))}>
            <PieceIcon type={taken.type} color={taken.color} />
          </span>
        ) : null}
        {pieces.map((p) => {
          const mine = held?.square === p.square;
          return (
            <span
              key={p.id}
              className={`${css.piece} ${mine ? css.held : p.square === picked || p.square === last?.to ? css.picked : ''} ${p.type === 'k' && p.color === loser ? css.fallen : ''}`}
              data-raised={p.square === picked || undefined}
              style={place(mine ? [held.x, held.y] : spot(p.square))}
            >
              <PieceIcon type={p.type} color={p.color} />
            </span>
          );
        })}
      </div>
    </div>
  );
}
