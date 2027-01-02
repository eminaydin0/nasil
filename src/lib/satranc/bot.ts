import { START_FEN } from './modes';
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

export function chooseMove(moves: string[], level: Level, { ms = 1100, random = Math.random, fen = START_FEN } = {}): string | null {
  const p = positionFrom(moves, fen);
  const book = fen !== START_FEN ? null : level !== 'acemi' || moves.length < 2 ? bookMove(moves, random) : null;
  if (book && p.gen().some((m) => moveName(m) === book)) return book;
  // Açılış kitabı olmayan dizilişte ilk hamle hep aynı olmasın
  const fresh = fen !== START_FEN && moves.length < 2;
  if (level === 'usta' && !fresh) return think(p, { ms })?.move ?? null;
  const { depth, noise } = level === 'usta' ? { depth: 4, noise: 15 } : WANDER[level];
  const list = scoreMoves(p, depth);
  // Mat gördüyse kaçırmaz; onun dışında puanı biraz bulanık görür
  if (!list.length || list[0].score > 20000) return list[0]?.move ?? null;
  return list.map((f) => ({ ...f, score: f.score + (random() + random() - 1) * noise })).sort((a, b) => b.score - a.score)[0].move;
}

export const hintMove = (moves: string[], fen = START_FEN) => think(positionFrom(moves, fen), { ms: 700 })?.move ?? null;
