import { Chess } from 'chess.js';
import { MODES, START_FEN, fenForStart } from './modes';
import type { Color, Level, Mode, Odds, Result, Side, Table } from './types';

export const LEVELS: { id: Level; label: string; note: string }[] = [
  { id: 'acemi', label: 'Acemi', note: 'Yeni öğrenene' },
  { id: 'orta', label: 'Orta', note: 'Hata affetmez' },
  { id: 'usta', label: 'Usta', note: 'Zor rakip' },
];
export const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

const cache = { key: '', chess: new Chess() };
/** Başlangıç dizilişi ve hamle listesinden konum. Aynı liste art arda istenirse yeniden oynatılmaz; dönen nesne değiştirilmemelidir. */
export function replay(moves: string[], fen = START_FEN): Chess {
  const key = `${fen}|${moves.join()}`;
  if (key === cache.key) return cache.chess;
  const chess = new Chess(fen);
  for (const m of moves) chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
  cache.key = key;
  cache.chess = chess;
  return chess;
}

export function resultOf(chess: Chess): Result | null {
  if (chess.isCheckmate()) return { winner: other(chess.turn()), reason: 'mat' };
  if (chess.isStalemate()) return { winner: null, reason: 'pat' };
  if (chess.isInsufficientMaterial()) return { winner: null, reason: 'yetersiz' };
  if (chess.isThreefoldRepetition()) return { winner: null, reason: 'tekrar' };
  if (chess.isDrawByFiftyMoves()) return { winner: null, reason: 'elli' };
  return null;
}

const START = { phase: 'menu', match: 0, fen: START_FEN, mode: 'klasik', odds: 'yok', moves: [], hostColor: 'w', result: null, draw: null, takeback: 0, side: 'w', level: 'acemi', guest: null, away: false, room: null } as const;

/** Cihazdaki kaydı geri yükler; bozuk ya da eski kayıt yeni masaya döner. */
export function restoreTable(saved: unknown, hostId: string): Table {
  const fresh: Table = { ...START, moves: [], host: { id: hostId, name: '' } };
  const s = saved as Table | null;
  if (!s || typeof s !== 'object' || s.host?.id !== hostId || !Array.isArray(s.moves) || !s.moves.every((m) => typeof m === 'string' && UCI.test(m))) return fresh;
  try {
    replay(s.moves, s.fen);
  } catch {
    return fresh;
  }
  return {
    ...fresh,
    ...s,
    level: LEVELS.some((l) => l.id === s.level) ? s.level : 'acemi',
    mode: MODES.some((m) => m.id === s.mode) ? s.mode : 'klasik',
    odds: s.odds === 'kale' || s.odds === 'vezir' ? s.odds : 'yok',
  };
}

const cleanName = (name: unknown) => String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 20);
export const colorOf = (t: Table, id: string): Color | null => (id === t.host.id ? t.hostColor : id === t.guest?.id ? other(t.hostColor) : null);
/** Sırası gelen bilgisayar mı? */
export const isBotTurn = (t: Table) => t.phase === 'playing' && (!t.guest || t.away) && replay(t.moves, t.fen).turn() !== t.hostColor;

export type Action =
  | { type: 'move'; match: number; ply: number; color: Color | null; uci: string }
  | { type: 'start'; match: number; color?: Color; swap?: boolean }
  | { type: 'undo' }
  | { type: 'resign'; match: number; color: Color | null }
  | { type: 'draw'; match: number; ply: number; color: Color | null }
  | { type: 'lobby' }
  | { type: 'side'; side: Side }
  | { type: 'level'; level: Level }
  | { type: 'mode'; mode: Mode }
  | { type: 'odds'; odds: Odds }
  | { type: 'name'; name: string }
  | { type: 'room'; room: string }
  | { type: 'seat'; id: string; name: string }
  | { type: 'leave'; id: string }
  | { type: 'away' };

export function tableReducer(t: Table, a: Action): Table {
  switch (a.type) {
    case 'move': {
      const chess = replay(t.moves, t.fen);
      // Geç kalan ya da sırası olmayan istek yok sayılır
      if (t.phase !== 'playing' || a.match !== t.match || a.ply !== t.moves.length || a.color !== chess.turn() || typeof a.uci !== 'string' || !UCI.test(a.uci)) return t;
      const next = new Chess(chess.fen());
      try {
        next.move({ from: a.uci.slice(0, 2), to: a.uci.slice(2, 4), promotion: a.uci[4] });
      } catch {
        return t;
      }
      const moves = [...t.moves, a.uci];
      const result = resultOf(replay(moves, t.fen));
      return { ...t, moves, result, phase: result ? 'over' : 'playing', draw: null };
    }
    case 'start': {
      const color = a.swap ? other(t.hostColor) : a.color ?? (t.side === 'sans' ? 'w' : t.side);
      return { ...t, phase: 'playing', match: a.match, fen: fenForStart(t, color, a.match), moves: [], hostColor: color, result: null, draw: null, takeback: 0, away: false };
    }
    case 'undo': {
      // Yalnız bilgisayara karşı: kendi son hamlenden öncesine döner
      if (t.guest || t.phase === 'menu' || !t.moves.length) return t;
      const mine = replay(t.moves, t.fen).turn() === t.hostColor;
      const moves = t.moves.slice(0, mine ? -2 : -1);
      if (mine && t.moves.length < 2) return t;
      return { ...t, moves, phase: 'playing', result: null, takeback: t.takeback + 1 };
    }
    case 'resign':
      if (t.phase !== 'playing' || !a.color || a.match !== t.match) return t;
      return { ...t, phase: 'over', result: { winner: other(a.color), reason: 'terk' } };
    case 'draw':
      if (t.phase !== 'playing' || !a.color || a.match !== t.match || a.ply !== t.moves.length || !t.guest) return t;
      if (t.draw && t.draw !== a.color) return { ...t, phase: 'over', draw: null, result: { winner: null, reason: 'anlasma' } };
      return { ...t, draw: a.color };
    case 'lobby':
      return { ...t, phase: 'menu', moves: [], result: null, draw: null };
    case 'side':
      return { ...t, side: a.side };
    case 'level':
      return { ...t, level: a.level };
    case 'mode':
      return { ...t, mode: a.mode };
    case 'odds':
      return { ...t, odds: a.odds };
    case 'name':
      return { ...t, host: { ...t.host, name: String(a.name).slice(0, 20) } };
    case 'room':
      return { ...t, room: a.room };
    case 'seat': {
      const name = cleanName(a.name);
      if (!name || a.id === t.host.id) return t;
      if (t.guest?.id === a.id) return t.away || t.guest.name !== name ? { ...t, away: false, guest: { id: a.id, name } } : t;
      if (t.guest) return t;
      // Bilgisayara karşı süren oyunun ortasına oturulmaz: misafir masada bekler, oyun bilgisayarla biter
      return { ...t, guest: { id: a.id, name }, away: t.phase === 'playing' };
    }
    case 'leave':
      return t.guest?.id === a.id ? { ...t, guest: null, away: false, draw: null } : t;
    case 'away':
      return t.guest ? { ...t, away: true, draw: null } : t;
    default:
      return t;
  }
}
