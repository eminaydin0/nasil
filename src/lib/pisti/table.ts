/**
 * Masa: lobi, oturanlar ve süren maç. Masayı kuran cihazda useReducer ile yaşar.
 * Oyunun kendisi `game`dir; `seats` hangi koltukta hangi telefonun oturduğunu tutar (bot: null).
 */
import { BOT_NAMES, LEVELS, SIZES, TARGETS } from './config.ts';
import { allCards, createDeck, emptyGame, nextRound, playCard, startMatch } from './engine.ts';
import { arrange, seatPeople, sitDown, type Human, type Order, type Sitter } from '../seating.ts';
import type { Card, Game, LastMove, Level, RoundScore, View } from './types.ts';

export type { Human, Sitter };
export type Table = {
  size: number;
  pairs: boolean; // eşli: dört kişi, karşılıklı oturanlar ortak
  target: number;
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
export type GuestTable = Pick<Table, 'size' | 'pairs' | 'target' | 'room' | 'humans' | 'seats'> & { sitters: Sitter[]; playing: boolean; view: View | null };

export type TableAction =
  | { type: 'size'; size: number }
  | { type: 'pairs'; pairs: boolean }
  | { type: 'target'; target: number }
  | { type: 'level'; level: Level }
  | { type: 'room'; room: string }
  | { type: 'name'; id: string; name: string }
  | { type: 'seat'; id: string; name: unknown }
  | { type: 'order'; order: Order }
  | { type: 'sit'; id: string; seat: number }
  | { type: 'leave'; id: string }
  | { type: 'away'; id: string }
  | { type: 'start'; match: number; deck: Card[]; dealer: number }
  | { type: 'nextRound'; deck: Card[] }
  | { type: 'play'; match: number; seq: number; seat: number; cardId: string }
  | { type: 'lobby' };

const MAX = SIZES[SIZES.length - 1];
const cleanName = (name: unknown) => String(name || '').replace(/\s+/g, ' ').trim().slice(0, 20);
/** Eşli masa hep 4 kişiliktir; tekli 2-4, ama masadaki insandan az olamaz. */
const fitSize = (size: number, pairs: boolean, humans: Human[]) => (pairs ? 4 : Math.min(MAX, Math.max(2, humans.length, size)));
/** Yeni gelene yer yoksa: iki kişilik masa eşliye döner, herkesin tek oynadığı masa bir kişi büyür. */
function grow(size: number, pairs: boolean, humans: Human[]) {
  const paired = pairs || (humans.length > 2 && size === 2);
  return { pairs: paired, size: fitSize(size, paired, humans) };
}

/** Masaya oturacaklar, koltuk sırasıyla. */
export const lineup = ({ humans, size, order }: Pick<Table, 'humans' | 'size' | 'order'>): Sitter[] => seatPeople(order, humans, size, BOT_NAMES);

/** Kayıttan gelen oyun: 52 kartın hepsi tam ve tek değilse atılır. */
export function validGame(game: Game | undefined): boolean {
  try {
    if (!game || !['playing', 'roundEnd', 'matchEnd'].includes(game.phase)) return false;
    const count = game.players.length;
    const known = createDeck().map((c) => c.id).sort().join();
    return (
      SIZES.includes(count) && game.turn >= 0 && game.turn < count && (game.teams.length === count || (count === 4 && game.teams.length === 2)) &&
      game.teams.every((t) => Number.isFinite(t.total) && Array.isArray(t.pistis)) &&
      game.hidden >= 0 && game.hidden <= game.center.length && Array.isArray(game.seen) &&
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
  const humans = (saved.some((h) => h.kind === 'host') ? saved : [{ id: hostId, name: '', kind: 'host' as const }, ...saved]).slice(0, MAX);
  const alive = validGame(value.game) && Array.isArray(value.seats) && value.seats.includes(hostId) && value.seats.length === value.game!.players.length;
  return {
    ...grow(Number(value.size) || 2, typeof value.pairs === 'boolean' ? value.pairs : Number(value.size) === 4, humans),
    target: TARGETS.includes(Number(value.target)) ? Number(value.target) : 101,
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
    case 'size':
      return { ...table, size: fitSize(action.size, table.pairs, table.humans) };
    case 'pairs':
      return { ...table, pairs: action.pairs, size: fitSize(2, action.pairs, table.humans) };
    case 'target':
      return TARGETS.includes(action.target) ? { ...table, target: action.target } : table;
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
      return { ...table, away, humans, ...grow(table.size, table.pairs, humans) };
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
      const game = startMatch({ players: sitters, pairs: table.pairs, target: table.target, deck: action.deck, dealer: action.dealer });
      return { ...table, game, match: action.match, seq: 0, last: null, history: [], seats: sitters.map((s) => s.id), away: [] };
    }
    case 'nextRound': {
      const game = nextRound(table.game, action.deck);
      return game === table.game ? table : { ...table, game, last: null };
    }
    case 'play': {
      if (action.match !== table.match || action.seq !== table.seq || action.seat !== table.game.turn) return table;
      const played = playCard(table.game, String(action.cardId));
      if (!played) return table;
      return { ...table, game: played.game, last: played.last, seq: table.seq + 1, history: played.scores ? [...table.history, played.scores] : table.history };
    }
    case 'lobby':
      return { ...table, game: emptyGame(), last: null, history: [], seats: [], away: [] };
    default:
      return table;
  }
}

/** Bir koltuğun görebildiği her şey. Botlar ve telefonlar yalnız bunu alır. */
export function viewFor({ game, seats, away, match, seq, last, history }: Table, me: number): View {
  const { phase, players, teams, deck, center, hidden, seen, found, dealer, turn, round, target } = game;
  return {
    phase,
    players: players.map((p, i) => ({ ...p, hand: i === me ? p.hand : [], handCount: p.hand.length, away: seats[i] !== null && away.includes(seats[i]) })),
    teams: teams.map((t) => ({ cards: t.won.length, pistis: t.pistis, total: t.total })),
    center: center.slice(hidden),
    hidden,
    seen,
    found: found?.seat === me ? found.cards : [],
    deckCount: deck.length,
    dealer,
    turn,
    round,
    target,
    me,
    match,
    seq,
    last,
    history,
  };
}

export function tableFor(table: Table, id: string): GuestTable {
  const { size, pairs, target, room, humans, game, seats } = table;
  const seat = seats.indexOf(id);
  return { size, pairs, target, room, humans, seats, sitters: lineup(table), playing: game.phase !== 'menu', view: seat >= 0 ? viewFor(table, seat) : null };
}
