/**
 * Masa: lobi, oturanlar ve süren maç. Masayı kuran cihazda useReducer ile yaşar.
 * Oyunun kendisi `game`dir; `seats` hangi koltukta hangi telefonun oturduğunu tutar (bot: null).
 */
import { BOT_NAMES } from '../pisti/config.ts';
import { arrange, seatPeople, sitDown, type Human, type Order, type Sitter } from '../seating.ts';
import { LEVELS, MODES, ROUNDS, handSize, sizeOf } from './config.ts';
import { SUITS, allCards, applyMove, createDeck, emptyGame, nextDeal, startMatch } from './engine.ts';
import type { Card, Game, LastMove, Level, Mode, Move, RoundScore, View } from './types.ts';

export type { Human, Sitter };
export type Table = {
  mode: Mode;
  rounds: number;
  level: Level;
  room: string | null;
  humans: Human[];
  order: Order; // lobide seçilen koltuklar
  match: number;
  seq: number; // maçtaki hamle numarası; iki kez gelen hamle bununla elenir
  game: Game;
  last: LastMove | null;
  history: RoundScore[][];
  seats: (string | null)[];
  away: string[]; // masadan kalkan: yerine bot oynar
};
/** Misafir telefona giden masa */
export type GuestTable = Pick<Table, 'mode' | 'rounds' | 'room' | 'humans' | 'seats'> & { sitters: Sitter[]; playing: boolean; view: View | null };

export type TableAction =
  | { type: 'mode'; mode: Mode }
  | { type: 'rounds'; rounds: number }
  | { type: 'level'; level: Level }
  | { type: 'room'; room: string }
  | { type: 'name'; id: string; name: string }
  | { type: 'seat'; id: string; name: unknown }
  | { type: 'order'; order: Order }
  | { type: 'sit'; id: string; seat: number }
  | { type: 'leave'; id: string }
  | { type: 'away'; id: string }
  | { type: 'start'; match: number; deck: Card[]; dealer: number }
  | { type: 'deal'; deck: Card[] } // yeni tur ya da herkes pas dedi
  | { type: 'move'; match: number; seq: number; seat: number; move: Move }
  | { type: 'lobby' };

const MAX = 4;
const cleanName = (name: unknown) => String(name || '').replace(/\s+/g, ' ').trim().slice(0, 20);
/** Dört kişi üç kişilik gömmeliye sığmaz: masa ihaleliye döner. */
const fitMode = (mode: Mode, humans: Human[]): Mode => (humans.length > sizeOf(mode) ? 'ihaleli' : mode);

/** Masaya oturacaklar, koltuk sırasıyla. */
export const lineup = ({ humans, mode, order }: Pick<Table, 'humans' | 'mode' | 'order'>): Sitter[] => seatPeople(order, humans, sizeOf(mode), BOT_NAMES);

/** Kayıttan gelen oyun: 52 kartın hepsi tam ve tek değilse atılır. */
export function validGame(game: Game | undefined): boolean {
  try {
    if (!game || !MODES.some((m) => m.id === game.mode) || !['bid', 'passed', 'trump', 'bury', 'playing', 'roundEnd', 'matchEnd'].includes(game.phase)) return false;
    const count = sizeOf(game.mode);
    const seat = (n: number) => Number.isInteger(n) && n >= 0 && n < count;
    const ids = allCards(game).map((c) => c.id).sort().join();
    return (
      game.players.length === count && seat(game.turn) && seat(game.dealer) && (game.declarer === -1 || seat(game.declarer)) &&
      game.totals.length === (game.mode === 'esli' ? 2 : count) && game.totals.every(Number.isFinite) &&
      game.calls.length === count && game.tricks.length === count && game.tricks.every(Number.isInteger) && Array.isArray(game.taken) &&
      game.bid >= 0 && game.bid <= handSize(game.mode) && (game.phase !== 'playing' || SUITS.includes(game.trump!)) &&
      game.played.every((p) => seat(p.seat)) && allCards(game).every((c) => c.id === c.suit + c.rank) &&
      ids === createDeck().map((c) => c.id).sort().join()
    );
  } catch {
    return false;
  }
}

export function restoreTable(raw: Partial<Table> | null, hostId: string): Table {
  const value: Partial<Table> = raw && typeof raw === 'object' ? raw : {};
  const saved = (Array.isArray(value.humans) ? value.humans : [])
    .filter((h) => h && typeof h.id === 'string' && (h.kind === 'remote' || h.id === hostId))
    .map((h): Human => ({ id: h.id, name: String(h.name || '').slice(0, 20), kind: h.kind === 'remote' ? 'remote' : 'host' }));
  const humans = (saved.some((h) => h.kind === 'host') ? saved : [{ id: hostId, name: '', kind: 'host' as const }, ...saved]).slice(0, MAX);
  const alive = validGame(value.game) && Array.isArray(value.seats) && value.seats.includes(hostId) && value.seats.length === value.game!.players.length;
  return {
    mode: fitMode(MODES.find((m) => m.id === value.mode)?.id ?? 'ihaleli', humans),
    rounds: ROUNDS.includes(Number(value.rounds)) ? Number(value.rounds) : 5,
    level: LEVELS.some((l) => l.id === value.level) ? value.level! : 'usta',
    room: typeof value.room === 'string' ? value.room : null,
    humans,
    order: Array.isArray(value.order) ? value.order : [],
    match: alive ? Number(value.match) || 1 : 0,
    seq: alive ? Number(value.seq) || 0 : 0,
    game: alive ? value.game! : emptyGame(),
    last: alive ? value.last ?? null : null,
    history: alive && Array.isArray(value.history) ? value.history : [],
    seats: alive ? value.seats! : [],
    away: Array.isArray(value.away) ? value.away : [],
  };
}

export function tableReducer(table: Table, action: TableAction): Table {
  switch (action.type) {
    case 'mode':
      return { ...table, mode: fitMode(action.mode, table.humans) };
    case 'rounds':
      return ROUNDS.includes(action.rounds) ? { ...table, rounds: action.rounds } : table;
    case 'level':
      return { ...table, level: action.level };
    case 'room':
      return { ...table, room: table.room || action.room };
    case 'name':
      return { ...table, humans: table.humans.map((h) => (h.id === action.id ? { ...h, name: action.name.slice(0, 20) } : h)) };
    case 'seat': {
      // Telefondan gelen: yeni oyuncu, adını değiştiren ya da geri dönen
      const name = cleanName(action.name);
      const found = table.humans.find((h) => h.id === action.id);
      const away = table.away.includes(action.id) ? table.away.filter((id) => id !== action.id) : table.away;
      if (found) {
        if (away === table.away && (!name || name === found.name || found.kind !== 'remote')) return table;
        return { ...table, away, humans: table.humans.map((h) => (h === found && h.kind === 'remote' && name ? { ...h, name } : h)) };
      }
      if (table.humans.length >= MAX) return table;
      const humans: Human[] = [...table.humans, { id: action.id, name, kind: 'remote' }];
      return { ...table, away, humans, mode: fitMode(table.mode, humans) };
    }
    case 'order':
      return { ...table, order: arrange(action.order, table.humans, sizeOf(table.mode)) };
    case 'sit':
      if (table.game.phase !== 'menu') return table;
      return { ...table, order: sitDown(arrange(table.order, table.humans, sizeOf(table.mode)), action.id, action.seat) };
    case 'leave':
      if (!table.humans.some((h) => h.id === action.id && h.kind === 'remote')) return table;
      return { ...table, humans: table.humans.filter((h) => h.id !== action.id), away: [...table.away, action.id] };
    case 'away':
      return table.away.includes(action.id) ? table : { ...table, away: [...table.away, action.id] };
    case 'start': {
      const sitters = lineup(table);
      const game = startMatch({ players: sitters, mode: table.mode, rounds: table.rounds, deck: action.deck, dealer: action.dealer });
      return { ...table, game, match: action.match, seq: 0, last: null, history: [], seats: sitters.map((s) => s.id), away: [] };
    }
    case 'deal': {
      const game = nextDeal(table.game, action.deck);
      return game === table.game ? table : { ...table, game, last: null };
    }
    case 'move': {
      if (action.match !== table.match || action.seq !== table.seq || action.seat !== table.game.turn) return table;
      const done = applyMove(table.game, action.move);
      if (!done) return table;
      return { ...table, game: done.game, last: done.last, seq: table.seq + 1, history: done.scores ? [...table.history, done.scores] : table.history };
    }
    case 'lobby':
      return { ...table, game: emptyGame(), last: null, history: [], seats: [], away: [] };
    default:
      return table;
  }
}

/** Bir koltuğun görebildiği her şey. Botlar ve telefonlar yalnız bunu alır. */
export function viewFor({ game, seats, away, match, seq, last, history }: Table, me: number): View {
  const { players, kitty, taken, buried, ...open } = game;
  const mine = game.declarer === me;
  return {
    ...open,
    players: players.map((p, i) => ({ ...p, hand: i === me ? p.hand : [], handCount: p.hand.length, away: seats[i] !== null && away.includes(seats[i]) })),
    kittyCount: kitty.length,
    taken: mine ? taken : [],
    buried: mine ? buried : [],
    me,
    match,
    seq,
    last,
    history,
  };
}

export function tableFor(table: Table, id: string): GuestTable {
  const { mode, rounds, room, humans, game, seats } = table;
  const seat = seats.indexOf(id);
  return { mode, rounds, room, humans, seats, sitters: lineup(table), playing: game.phase !== 'menu', view: seat >= 0 ? viewFor(table, seat) : null };
}
