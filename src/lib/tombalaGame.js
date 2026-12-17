/**
 * Tombala masası — oyuncular, çekiliş ve ödüller (saf mantık).
 *
 * Masayı kuran telefon durumu tutar; odadakiler yalnızca bu durumu görüntüler ve istek yollar.
 * Ödüller: 1 = birinci çinko, 2 = ikinci çinko, 3 = tombala. Bir ödülü aynı sayıda
 * tamamlayanlar paylaşır; sonraki sayı çekilince o ödül kapanır.
 */
import { ROWS, completedRows, drawNumber, generateCard, isValidCard, sanitizeDrawn } from './tombala.js';

export const MAX_TABLE = 12;
export const PRIZES = { 1: 'Birinci çinko', 2: 'İkinci çinko', 3: 'Tombala' };
const BOTS = ['Hayriye Teyze', 'Kemal Amca', 'Rıza Dede', 'Nermin Yenge', 'Orhan Enişte', 'Suzan Hala'];
const KINDS = ['host', 'local', 'bot', 'remote'];

export function newTable(hostId) {
  return {
    phase: 'lobby',
    game: 0,
    room: null,
    manual: false,
    each: 1,
    players: [
      { id: hostId, name: '', kind: 'host', cards: [] },
      { id: 'bot-0', name: BOTS[0], kind: 'bot', cards: [] },
      { id: 'bot-1', name: BOTS[1], kind: 'bot', cards: [] },
    ],
    drawn: [],
    prizes: {},
  };
}

export function sanitizeTable(raw, hostId) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.players)) return newTable(hostId);
  const players = raw.players
    .filter((p) => p && typeof p.id === 'string' && KINDS.includes(p.kind))
    .slice(0, MAX_TABLE)
    .map((p) => ({
      id: p.id,
      name: String(p.name || '').slice(0, 20),
      kind: p.kind,
      cards: (Array.isArray(p.cards) ? p.cards : []).filter(isValidCard).slice(0, 3),
    }));
  const ids = new Set(players.map((p) => p.id));
  const prizes = {};
  for (const k of [1, 2, 3]) {
    const prize = raw.prizes?.[k];
    const who = Array.isArray(prize?.who) ? prize.who.filter((id) => ids.has(id)) : [];
    if (who.length) prizes[k] = { at: Number(prize.at) || 0, who };
  }
  return {
    phase: ['lobby', 'play', 'over'].includes(raw.phase) ? raw.phase : 'lobby',
    game: Number(raw.game) || 0,
    room: typeof raw.room === 'string' ? raw.room : null,
    manual: Boolean(raw.manual),
    each: [1, 2, 3].includes(raw.each) ? raw.each : 1,
    players,
    drawn: sanitizeDrawn(raw.drawn),
    prizes,
  };
}

export function playerName(player, index = 0) {
  return player.name.trim() || `Oyuncu ${index + 1}`;
}

export function addBot(table) {
  const taken = new Set(table.players.map((p) => p.name));
  const name = BOTS.find((n) => !taken.has(n));
  if (!name || table.players.length >= MAX_TABLE) return table;
  return { ...table, players: [...table.players, { id: `bot-${BOTS.indexOf(name)}`, name, kind: 'bot', cards: [] }] };
}

/** Yeni oyuncu; oyun sürüyorsa kartsız bekler, sonraki oyunda kart alır. */
export function addPlayer(table, { id, name, kind }) {
  const clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 20);
  const seated = table.players.find((p) => p.id === id);
  if (seated) {
    if (seated.kind !== kind) return table;
    return { ...table, players: table.players.map((p) => (p.id === id ? { ...p, name: clean || p.name } : p)) };
  }
  if (table.players.length >= MAX_TABLE) return table;
  return { ...table, players: [...table.players, { id, name: clean, kind, cards: [] }] };
}

export function removePlayer(table, id) {
  return { ...table, players: table.players.filter((p) => p.id !== id) };
}

export function startGame(table, rng = Math.random) {
  return {
    ...table,
    phase: 'play',
    game: table.game + 1,
    drawn: [],
    prizes: {},
    players: table.players.map((p) => ({ ...p, cards: Array.from({ length: table.each }, () => generateCard(rng)) })),
  };
}

/** İlk sayı çekilmeden kart beğenmeyen yenisini alır. */
export function redeal(table, id, rng = Math.random) {
  if (table.phase !== 'play' || table.drawn.length) return table;
  return {
    ...table,
    players: table.players.map((p) => (p.id === id && p.cards.length ? { ...p, cards: p.cards.map(() => generateCard(rng)) } : p)),
  };
}

export function bestRows(player, drawn) {
  return player.cards.reduce((best, card) => Math.max(best, completedRows(card, drawn)), 0);
}

/** k satır için en az kaç sayı eksik. */
export function missingFor(player, drawn, k) {
  const set = new Set(drawn);
  return player.cards.reduce((best, card) => {
    const missing = card.rows.map((row) => row.filter((n) => n !== null && !set.has(n)).length).sort((a, b) => a - b);
    return Math.min(best, missing.slice(0, k).reduce((a, b) => a + b, 0));
  }, Infinity);
}

/** Sıradaki ödül; hepsi alındıysa null. */
export function openPrize(table) {
  return [1, 2, 3].find((k) => !table.prizes[k]) ?? null;
}

function award(table, id, rows) {
  const at = table.drawn.length;
  let { prizes } = table;
  for (let k = 1; k <= Math.min(rows, ROWS); k += 1) {
    const prize = prizes[k];
    if (!prize) prizes = { ...prizes, [k]: { at, who: [id] } };
    else if (prize.at === at && !prize.who.includes(id)) prizes = { ...prizes, [k]: { at, who: [...prize.who, id] } };
  }
  return prizes === table.prizes ? table : { ...table, prizes, phase: prizes[3] ? 'over' : table.phase };
}

/** Elle kapatma: oyuncu "Çinko!" dediğinde. Kart torbayla karşılaştırılır. */
export function claim(table, id) {
  const player = table.players.find((p) => p.id === id);
  if (!player || table.phase === 'lobby') return table;
  return award(table, id, bestRows(player, table.drawn));
}

export function drawNext(table, rng = Math.random) {
  if (table.phase !== 'play') return table;
  const n = drawNumber(table.drawn, rng);
  if (n === null) return table;
  let next = { ...table, drawn: [...table.drawn, n] };
  // Elle kapatmada bilgisayar bir sayı geriden gelir: insanlara söylemek için süre kalır
  const seen = table.manual ? table.drawn : next.drawn;
  for (const player of next.players) {
    if (table.manual && player.kind !== 'bot') continue;
    next = award(next, player.id, bestRows(player, seen));
  }
  return next;
}

export function undoDraw(table) {
  return { ...table, drawn: table.drawn.slice(0, -1) };
}

/** Son çekilen sayıyla verilen ödüller: [{ k, who }] */
export function freshPrizes(table) {
  return [3, 2, 1].filter((k) => table.prizes[k]?.at === table.drawn.length).map((k) => ({ k, who: table.prizes[k].who }));
}
