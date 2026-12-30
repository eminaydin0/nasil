/**
 * Masa: lobi, oturanlar ve süren maç. Masayı kuran cihazda useReducer ile yaşar.
 * Oyunun kendisi `game`dir; `seats` hangi koltukta hangi telefonun oturduğunu tutar (bot: null).
 */
import { BOT_NAMES, MAX_PLAYERS, MIN_PLAYERS, ROUND_OPTIONS } from './config.ts';
import { allCards, createDeck, emptyGame, nextRound, playMove, startMatch, sumPoints } from './engine.ts';
import { arrange, seatPeople, sitDown, type Human, type Order, type Sitter } from '../seating.ts';
import type { Card, Game, LastMove, Move, View } from './types.ts';

export type { Human, Sitter };
export type Table = {
  size: number;
  rounds: number;
  room: string | null;
  humans: Human[];
  order: Order; // lobide seçilen koltuklar
  match: number;
  seq: number; // maçtaki hamle numarası; iki kez gelen hamle bununla elenir
  game: Game;
  last: LastMove | null;
  history: number[][]; // biten turların puanları: [tur][koltuk]
  seats: (string | null)[];
  away: string[]; // masadan kalkan: yerine bot oynar
};
/** Misafir telefona giden masa */
export type GuestTable = Pick<Table, 'size' | 'rounds' | 'room' | 'humans'> & { sitters: Sitter[]; playing: boolean; view: View | null };

export type TableAction =
  | { type: 'size'; size: number }
  | { type: 'rounds'; rounds: number }
  | { type: 'room'; room: string }
  | { type: 'name'; id: string; name: string }
  | { type: 'seat'; id: string; name: unknown }
  | { type: 'order'; order: Order }
  | { type: 'sit'; id: string; seat: number }
  | { type: 'leave'; id: string }
  | { type: 'away'; id: string }
  | { type: 'start'; match: number; deck: Card[]; dealer: number }
  | { type: 'nextRound'; deck: Card[] }
  | { type: 'play'; match: number; seq: number; seat: number; move: Move }
  | { type: 'lobby' };

const cleanName = (name: unknown) => String(name || '').replace(/\s+/g, ' ').trim().slice(0, 20);
const clampSize = (size: number, humans: Human[]) => Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, humans.length, size));

/** Masaya oturacaklar, koltuk sırasıyla. */
export const lineup = ({ humans, size, order }: Pick<Table, 'humans' | 'size' | 'order'>): Sitter[] => seatPeople(order, humans, size, BOT_NAMES);

/** Kayıttan gelen oyun: 52 kartın hepsi tam ve tek değilse atılır. */
export function validGame(game: Game | undefined): boolean {
  try {
    if (!game || !['playing', 'roundEnd', 'matchEnd'].includes(game.phase)) return false;
    const count = game.players.length;
    const known = createDeck().map((c) => c.id).sort().join();
    return (
      count >= MIN_PLAYERS && count <= MAX_PLAYERS && game.turn >= 0 && game.turn < count &&
      game.players.every((p) => Number.isFinite(p.total)) &&
      allCards(game).every((c) => c.id === c.suit + c.rank) &&
      allCards(game).map((c) => c.id).sort().join() === known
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
  const humans = (saved.some((h) => h.kind === 'host') ? saved : [{ id: hostId, name: '', kind: 'host' as const }, ...saved]).slice(0, MAX_PLAYERS);
  const alive = validGame(value.game) && Array.isArray(value.seats) && value.seats.includes(hostId) && value.seats.length === value.game!.players.length;
  return {
    size: clampSize(Number(value.size) || 4, humans),
    rounds: ROUND_OPTIONS.includes(Number(value.rounds)) ? Number(value.rounds) : 3,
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
    case 'size':
      return { ...table, size: clampSize(action.size, table.humans) };
    case 'rounds':
      return { ...table, rounds: action.rounds };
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
      if (table.humans.length >= MAX_PLAYERS) return table;
      const humans: Human[] = [...table.humans, { id: action.id, name, kind: 'remote' }];
      return { ...table, away, humans, size: clampSize(table.size, humans) };
    }
    case 'order':
      return { ...table, order: arrange(action.order, table.humans, table.size) };
    case 'sit':
      if (table.game.phase !== 'menu') return table;
      return { ...table, order: sitDown(arrange(table.order, table.humans, table.size), action.id, action.seat) };
    case 'leave':
      if (!table.humans.some((h) => h.id === action.id && h.kind === 'remote')) return table;
      return { ...table, humans: table.humans.filter((h) => h.id !== action.id), away: [...table.away, action.id] };
    case 'away':
      return table.away.includes(action.id) ? table : { ...table, away: [...table.away, action.id] };
    case 'start': {
      const sitters = lineup(table);
      const game = startMatch({ players: sitters, maxRounds: table.rounds, deck: action.deck, dealer: action.dealer % sitters.length });
      return { ...table, game, match: action.match, seq: 0, last: null, history: [], seats: sitters.map((s) => s.id), away: [] };
    }
    case 'nextRound': {
      const game = nextRound(table.game, action.deck);
      return game === table.game ? table : { ...table, game, last: null };
    }
    case 'play': {
      if (action.match !== table.match || action.seq !== table.seq || action.seat !== table.game.turn || !action.move) return table;
      const played = playMove(table.game, action.move);
      if (!played) return table;
      const ended = played.game.phase !== 'playing';
      return { ...table, ...played, seq: table.seq + 1, history: ended ? [...table.history, played.game.players.map((p) => sumPoints(p.pile))] : table.history };
    }
    case 'lobby':
      return { ...table, game: emptyGame(), last: null, history: [], seats: [], away: [] };
    default:
      return table;
  }
}

/** Bir koltuğun görebildiği her şey. Botlar ve telefonlar yalnız bunu alır. */
export function viewFor({ game, seats, away, match, seq, last, history }: Table, me: number): View {
  const { deck, players, ...open } = game;
  return {
    ...open,
    players: players.map((p, i) => ({ ...p, hand: i === me ? p.hand : [], handCount: p.hand.length, away: seats[i] !== null && away.includes(seats[i]) })),
    deckCount: deck.length,
    me,
    match,
    seq,
    last,
    history,
  };
}

export function tableFor(table: Table, id: string): GuestTable {
  const { size, rounds, room, humans, game, seats } = table;
  const seat = seats.indexOf(id);
  return { size, rounds, room, humans, sitters: lineup(table), playing: game.phase !== 'menu', view: seat >= 0 ? viewFor(table, seat) : null };
}
