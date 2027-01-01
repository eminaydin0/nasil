import { bookMove } from './openings';
import { moveName, positionFrom, scoreMoves, think } from './search';
import type { Level } from './types';

/**
 * Seviyeler. Acemi iki, orta üç hamle ileri bakar; puana eklenen şaşma payı kadar yanılır.
 * Usta süre yettiğince derine iner ve yanılmaz.
 */
const WANDER: Record<'acemi' | 'orta', { depth: number; noise: number }> = {
  acemi: { depth: 2, noise: 190 },
  orta: { depth: 3, noise: 35 },
};

export function chooseMove(moves: string[], level: Level, { ms = 1100, random = Math.random } = {}): string | null {
  const p = positionFrom(moves);
  const book = level !== 'acemi' || moves.length < 2 ? bookMove(moves, random) : null;
  if (book && p.gen().some((m) => moveName(m) === book)) return book;
  if (level === 'usta') return think(p, { ms })?.move ?? null;
  const { depth, noise } = WANDER[level];
  const list = scoreMoves(p, depth);
  // Mat gördüyse kaçırmaz; onun dışında puanı biraz bulanık görür
  if (!list.length || list[0].score > 20000) return list[0]?.move ?? null;
  return list.map((f) => ({ ...f, score: f.score + (random() + random() - 1) * noise })).sort((a, b) => b.score - a.score)[0].move;
}

export const hintMove = (moves: string[]) => think(positionFrom(moves), { ms: 700 })?.move ?? null;
