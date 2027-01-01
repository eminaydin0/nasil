/**
 * Bot. Yalnız kendi görünümünü (View) alır: rakip elleri, yerdeki ve başkasının gömdüğü kartlar orada yoktur.
 * Görmediği kartları rastgele ama görülenlerle çelişmeyecek biçimde dağıtır, turu sonuna kadar oynatıp en iyi sonucu seçer.
 */
import { shuffle } from '../shuffle.js';
import { KITTY } from './config.ts';
import { SUITS, callOptions, createDeck, legalCards, power, scoreRound, teamOf, trickOf, winning } from './engine.ts';
import type { Card, Level, Move, Play, Suit, View } from './types.ts';

type Random = () => number;
const SAMPLES: Record<Level, number> = { acemi: 10, usta: 36 };
const lowest = (cards: Card[]) => cards.reduce((a, b) => (power(b) < power(a) ? b : a));
const highest = (cards: Card[]) => cards.reduce((a, b) => (power(b) > power(a) ? b : a));

/** Denemelerde herkesin oynadığı çabuk ve makul kart. Acemi bot gerçekte de böyle oynar. */
function quickCard(hand: Card[], trick: Play[], trump: Suit | null, broken: boolean, seat: number, teams: number, count: number, attack: boolean, random: Random): Card {
  const legal = legalCards(hand, trick, trump, broken);
  if (legal.length === 1) return legal[0];
  const plain = legal.filter((c) => c.suit !== trump);
  if (!trick.length) {
    const trumps = legal.filter((c) => c.suit === trump);
    if (attack && trumps.length > 2) return highest(trumps); // ihaleyi alan rakiplerin kozunu bitirir
    const aces = plain.filter((c) => c.rank === 1);
    if (aces.length) return aces[0];
    const pool = plain.length ? plain : legal;
    const { suit } = pool[Math.floor(random() * pool.length)];
    return lowest(pool.filter((c) => c.suit === suit));
  }
  const best = winning(trick, trump);
  const wins = legal.filter((c) => winning([...trick, { seat, card: c }], trump).card === c);
  const last = trick.length === count - 1;
  const ours = teamOf(best.seat, teams) === teamOf(seat, teams);
  if (!wins.length || (ours && wins.length < legal.length)) return lowest(plain.length ? plain : legal);
  // Sonra oynayacak varsa en büyüğünü, sonuncuysa yeten en küçüğü
  return last || ours || wins[0].suit === trump ? lowest(wins) : highest(wins);
}

type Sim = { hands: Card[][]; trick: Play[]; trump: Suit | null; broken: boolean; turn: number; tricks: number[]; teams: number; attacker: number };

/** Turu sonuna kadar oynatır; koltukların aldığı el sayıları. */
function playOut({ hands, trick, trump, broken, turn, tricks, teams, attacker }: Sim, random: Random, first?: Card): number[] {
  const count = hands.length;
  const left = hands.map((hand) => [...hand]);
  const won = [...tricks];
  let table = [...trick];
  let opened = broken;
  let seat = turn;
  let forced = first;
  while (left[seat].length) {
    const card = forced ?? quickCard(left[seat], table, trump, opened, seat, teams, count, attacker >= 0 && teamOf(seat, teams) === teamOf(attacker, teams), random);
    forced = undefined;
    left[seat].splice(left[seat].indexOf(card), 1);
    table.push({ seat, card });
    if (card.suit === trump) opened = true;
    if (table.length === count) {
      seat = winning(table, trump).seat;
      won[seat] += 1;
      table = [];
    } else seat = (seat + 1) % count;
  }
  return won;
}

/** Oynanan kartlardan: hangi oyuncuda hangi renk kalmadı? */
function missing({ played, players, trump }: View): Set<Suit>[] {
  const count = players.length;
  const out = players.map(() => new Set<Suit>());
  played.forEach(({ seat, card }, i) => {
    const led = played[i - (i % count)].card.suit;
    if (card.suit === led) return;
    out[seat].add(led);
    if (trump && card.suit !== trump) out[seat].add(trump);
  });
  return out;
}

/** Görülmeyen kartların olası bir dağılımı. Artanlar yerdeki ya da gömülü kartlardır. */
function imagine(view: View, gone: Set<Suit>[], random: Random): { hands: Card[][]; rest: Card[] } {
  const { players, me, played, buried } = view;
  const known = new Set([...players[me].hand, ...buried, ...played.map((p) => p.card)].map((c) => c.id));
  const unseen = createDeck().filter((c) => !known.has(c.id));
  for (let attempt = 0; ; attempt += 1) {
    const strict = attempt < 12;
    const hands = players.map((p, i) => (i === me ? [...p.hand] : []));
    const rest: Card[] = [];
    const spare = unseen.length - players.reduce((sum, p, i) => sum + (i === me ? 0 : p.handCount), 0);
    const open = (card: Card) => players.flatMap((p, i) => (i !== me && hands[i].length < p.handCount && !(strict && gone[i].has(card.suit)) ? [i] : []));
    // Gidebileceği yer az olan kart önce dağıtılır
    const order = (shuffle(unseen, random) as Card[]).map((card) => ({ card, fits: open(card).length })).sort((a, b) => a.fits - b.fits);
    const fits = order.every(({ card }) => {
      const seats = open(card).flatMap((i) => Array<number>(players[i].handCount - hands[i].length).fill(i));
      const pick = Math.floor(random() * (seats.length + spare - rest.length));
      if (pick < seats.length) hands[seats[pick]].push(card);
      else if (rest.length < spare) rest.push(card);
      else return false;
      return true;
    });
    if (fits) return { hands, rest };
  }
}

/** Gömülecek kartlar: koz ve büyükler kalır, kısa renkler boşalır ki kesilebilsin. */
export function buryChoice(hand: Card[], trump: Suit | null): Card[] {
  const size = (suit: Suit) => hand.filter((c) => c.suit === suit).length;
  const worth = (c: Card) => (c.suit === trump ? 100 : 0) + (c.rank === 1 ? 50 : 0) + (c.rank === 13 && size(c.suit) > 1 ? 25 : 0) + size(c.suit) * 3 + power(c) / 2;
  return [...hand].sort((a, b) => worth(a) - worth(b)).slice(0, KITTY);
}

/** Koz bu renk olursa kendi takımının alacağı eller, her deneme için bir sayı. */
function forecast(view: View, trump: Suit, samples: number, random: Random): number[] {
  const { me, mode, players } = view;
  const teams = view.totals.length;
  const count = players.length;
  const gone = players.map(() => new Set<Suit>());
  return Array.from({ length: samples }, () => {
    const { hands, rest } = imagine(view, gone, random);
    if (mode === 'gommeli') {
      const full = view.phase === 'bid' ? [...hands[me], ...rest] : hands[me];
      const out = buryChoice(full, trump);
      hands[me] = full.filter((c) => !out.includes(c));
    }
    const turn = mode === 'koz' ? (view.dealer + 1) % count : me;
    const won = playOut({ hands, trick: [], trump, broken: false, turn, tricks: players.map(() => 0), teams, attacker: mode === 'koz' ? -1 : me }, random);
    return won.reduce((sum, n, seat) => sum + (teamOf(seat, teams) === teamOf(me, teams) ? n : 0), 0);
  });
}
const chance = (results: number[], need: number) => results.filter((n) => n >= need).length / results.length;
const mean = (results: number[]) => results.reduce((a, b) => a + b, 0) / results.length;

/** Her koz rengi için tahmin; eldeki en uzun iki renk yeter. */
function trumpPlans(view: View, samples: number, random: Random) {
  const { hand } = view.players[view.me];
  const weight = (suit: Suit) => hand.reduce((sum, c) => sum + (c.suit === suit ? 10 + power(c) : 0), 0);
  const suits = [...SUITS].sort((a, b) => weight(b) - weight(a)).slice(0, 2);
  return suits.map((suit) => ({ suit, results: forecast(view, suit, samples, random) }));
}

function chooseCall(view: View, level: Level, random: Random): number {
  const samples = SAMPLES[level];
  const options = callOptions(view);
  if (view.mode === 'koz') {
    const results = forecast(view, 'S', samples * 2, random);
    return options.reduce((best, n) => (n * (2 * chance(results, n) - 1) > best * (2 * chance(results, best) - 1) ? n : best), 1);
  }
  if (!options.length) return 0;
  const teams = view.totals.length;
  const partner = view.declarer >= 0 && teamOf(view.declarer, teams) === teamOf(view.me, teams);
  const need = options[0] + (partner ? 1 : 0); // ihale ortaktaysa ancak belirgin biçimde güçlüyse artırır
  const sure = level === 'usta' ? 0.62 : 0.5;
  return trumpPlans(view, samples, random).some(({ results }) => chance(results, need) >= sure) ? options[0] : 0;
}

function chooseTrump(view: View, level: Level, random: Random): Suit {
  const plans = trumpPlans(view, SAMPLES[level] * 2, random).map(({ suit, results }) => ({ suit, value: chance(results, view.bid) * 20 + mean(results) }));
  return plans.reduce((a, b) => (b.value > a.value ? b : a)).suit;
}

function chooseCard(view: View, level: Level, random: Random): string {
  const { me, players, trump, broken, declarer, tricks } = view;
  const count = players.length;
  const teams = view.totals.length;
  const trick = trickOf(view.played, count);
  const { hand } = players[me];
  const legal = legalCards(hand, trick, trump, broken);
  if (legal.length === 1) return legal[0].id;
  if (level === 'acemi') return quickCard(hand, trick, trump, broken, me, teams, count, teamOf(declarer, teams) === teamOf(me, teams) && declarer >= 0, random).id;

  const team = teamOf(me, teams);
  const gone = missing(view);
  const value = legal.map(() => 0);
  for (let i = 0; i < SAMPLES.usta; i += 1) {
    const { hands } = imagine(view, gone, random);
    legal.forEach((card, k) => {
      const won = playOut({ hands, trick, trump, broken, turn: me, tricks, teams, attacker: declarer }, random, card);
      const scores = scoreRound({ ...view, tricks: won }, teams);
      const others = scores.reduce((sum, s, t) => sum + (t === team ? 0 : s.points), 0) / (teams - 1);
      value[k] += scores[team].points - others * 0.4;
    });
  }
  // Eşit görünen kartlardan küçüğü atılır
  return legal.reduce((best, card, k) => (value[k] - power(card) * 0.3 > best.score ? { card, score: value[k] - power(card) * 0.3 } : best), { card: legal[0], score: -Infinity }).card.id;
}

export function chooseMove(view: View, level: Level = 'usta', random: Random = Math.random): Move {
  if (view.phase === 'bid') return { type: 'call', value: chooseCall(view, level, random) };
  if (view.phase === 'trump') return { type: 'trump', suit: chooseTrump(view, level, random) };
  if (view.phase === 'bury') return { type: 'bury', cards: buryChoice(view.players[view.me].hand, view.trump).map((c) => c.id) };
  return { type: 'play', cardId: chooseCard(view, level, random) };
}
