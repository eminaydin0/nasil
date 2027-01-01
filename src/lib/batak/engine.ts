/**
 * Batak kuralları: saf fonksiyonlar. React, zamanlayıcı ve rastgelelik yok; karılmış deste dışarıdan gelir.
 */
import { createDeck, teamOf } from '../pisti/engine.ts';
import { KITTY, MIN_BID, ROUNDS, handSize, sizeOf } from './config.ts';
import type { Card, Game, LastMove, Mode, Move, Play, RoundScore, Suit } from './types.ts';

export { createDeck, teamOf };
/** Elde duruş sırası: siyah ve kırmızı yan yana gelmesin diye dönüşümlü */
export const SUITS: Suit[] = ['S', 'H', 'C', 'D'];
/** As en büyüktür */
export const power = ({ rank }: Card) => (rank === 1 ? 14 : rank);
export const sortHand = (cards: Card[]) => [...cards].sort((a, b) => SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit) || power(b) - power(a));

export const emptyGame = (mode: Mode = 'ihaleli'): Game => ({
  mode, phase: 'menu', players: [], totals: [], calls: [], bid: 0, declarer: -1, trump: null, kitty: [], taken: [], buried: [], played: [], tricks: [], broken: false, dealer: 0, turn: 0, deal: 0, round: 0, rounds: 5,
});

function dealRound(game: Game, deck: Card[], dealer: number, round: number): Game {
  const count = game.players.length;
  const size = handSize(game.mode);
  return {
    ...game,
    players: game.players.map((player, i) => ({ ...player, hand: sortHand(deck.slice(i * size, (i + 1) * size)) })),
    phase: 'bid',
    calls: game.players.map(() => null),
    bid: 0,
    declarer: -1,
    trump: game.mode === 'koz' ? 'S' : null,
    kitty: deck.slice(count * size),
    taken: [],
    buried: [],
    played: [],
    tricks: game.players.map(() => 0),
    broken: false,
    dealer,
    turn: (dealer + 1) % count,
    deal: game.deal + 1,
    round,
  };
}

export function startMatch({ players, mode, rounds, deck, dealer }: { players: { name: string; isBot: boolean }[]; mode: Mode; rounds: number; deck: Card[]; dealer: number }): Game {
  const count = sizeOf(mode);
  if (players.length !== count) throw new Error(`Bu oyun ${count} kişiliktir`);
  if (!ROUNDS.includes(rounds)) throw new Error(`Tur sayısı ${rounds} olamaz`);
  const seated = players.map(({ name, isBot }) => ({ name, isBot, hand: [] }));
  return dealRound({ ...emptyGame(mode), players: seated, rounds, totals: Array.from({ length: mode === 'esli' ? 2 : count }, () => 0) }, deck, dealer % count, 1);
}

/** Yeni tur ya da herkes pas dediyse aynı turun yeniden dağıtımı; dağıtıcılık sıradakine geçer. */
export function nextDeal(game: Game, deck: Card[]): Game {
  if (game.phase !== 'roundEnd' && game.phase !== 'passed') return game;
  return dealRound(game, deck, (game.dealer + 1) % game.players.length, game.round + (game.phase === 'roundEnd' ? 1 : 0));
}

/** Ortadaki, henüz tamamlanmamış el. */
export const trickOf = (played: Play[], count: number): Play[] => played.slice(played.length - (played.length % count));

/** Eli şu an alan kart: en büyük koz, koz yoksa açılan rengin en büyüğü. */
export function winning(trick: Play[], trump: Suit | null): Play {
  return trick.reduce((best, play) => {
    if (play.card.suit === best.card.suit) return power(play.card) > power(best.card) ? play : best;
    return play.card.suit === trump ? play : best;
  });
}

/** Şu an atılabilecek kartlar: renge uyulur, yerdeki geçilebiliyorsa geçilir, renk yoksa koz atılır. */
export function legalCards(hand: Card[], trick: Play[], trump: Suit | null, broken: boolean): Card[] {
  if (!trick.length) {
    const plain = hand.filter((card) => card.suit !== trump);
    return broken || !plain.length ? hand : plain; // koz düşmeden kozla çıkılmaz
  }
  const led = trick[0].card.suit;
  const best = winning(trick, trump).card;
  const raise = (cards: Card[]) => {
    const higher = cards.filter((card) => card.suit !== best.suit || power(card) > power(best));
    return higher.length ? higher : cards;
  };
  const same = hand.filter((card) => card.suit === led);
  if (same.length) return best.suit === led ? raise(same) : same; // el kozla kesildiyse büyütmek gerekmez
  const trumps = hand.filter((card) => card.suit === trump);
  return trumps.length ? raise(trumps) : hand;
}

/** Sıradakinin söyleyebileceği sayılar. Pas ayrıca vardır; koz maçada pas yoktur. */
export function callOptions({ mode, bid }: Pick<Game, 'mode' | 'bid'>): number[] {
  const from = mode === 'koz' ? 1 : Math.max(MIN_BID, bid + 1);
  return Array.from({ length: Math.max(0, handSize(mode) - from + 1) }, (_, i) => from + i);
}

/** Koltukların aldığı eller → takımların aldığı eller */
export const teamTricks = (tricks: number[], teams: number) => Array.from({ length: teams }, (_, team) => tricks.reduce((sum, n, seat) => sum + (teamOf(seat, teams) === team ? n : 0), 0));

/**
 * Tur puanı. İhalede: sözünü tutan aldığı el kadar yazar, batan ihale kadar eksi; ötekiler aldıkları kadar, hiç alamayan ihale kadar eksi.
 * Koz maçada: sözünü tutan söylediği kadar yazar, tutamayan o kadar eksi.
 */
export function scoreRound({ mode, bid, declarer, calls, tricks }: Pick<Game, 'mode' | 'bid' | 'declarer' | 'calls' | 'tricks'>, teams: number): RoundScore[] {
  return teamTricks(tricks, teams).map((took, team) => {
    if (mode === 'koz') {
      const said = calls[team] ?? 0;
      return { said, took, points: took >= said ? said : -said, bust: took < said };
    }
    const said = teamOf(declarer, teams) === team ? bid : 0;
    const bust = said ? took < said : took === 0;
    return { said, took, points: bust ? -bid : took, bust };
  });
}

/** Önde olan takımlar; eşitlikte birden çok. */
export function leaders(totals: number[]): number[] {
  const best = Math.max(...totals);
  return totals.flatMap((total, team) => (total === best ? [team] : []));
}

type Result = { game: Game; last: LastMove; scores: RoundScore[] | null };

function call(game: Game, value: number): Result | null {
  const { turn: seat, mode } = game;
  const count = game.players.length;
  if (value === 0 ? mode === 'koz' : !callOptions(game).includes(value)) return null;
  const calls = game.calls.map((c, i) => (i === seat ? value : c));
  const done = (next: Partial<Game>, won = -1): Result => ({ game: { ...game, calls, ...next }, last: { seat, kind: 'call', value, won }, scores: null });
  const next = (seat + 1) % count;

  if (mode === 'koz') return done({ turn: next, phase: calls.includes(null) ? 'bid' : 'playing' });

  const bid = value || game.bid;
  const declarer = value ? seat : game.declarer;
  // Pas diyen bir daha konuşmaz. Söz dönüp ihalenin sahibine gelirse ihale biter
  let turn = next;
  while (calls[turn] === 0 && turn !== seat) turn = (turn + 1) % count;
  if (calls.every((c) => c === 0)) return done({ phase: 'passed', bid: 0, declarer: -1 });
  if (turn !== declarer && bid < handSize(mode)) return done({ bid, declarer, turn });
  const players = game.players.map((p, i) => (i === declarer ? { ...p, hand: sortHand([...p.hand, ...game.kitty]) } : p));
  return done({ bid, declarer, turn: declarer, phase: 'trump', players, taken: game.kitty.map((c) => c.id), kitty: [] }, declarer);
}

function play(game: Game, cardId: string): Result | null {
  const { turn: seat, trump, played } = game;
  const count = game.players.length;
  const hand = game.players[seat].hand;
  const trick = trickOf(played, count);
  const card = legalCards(hand, trick, trump, game.broken).find((c) => c.id === cardId);
  if (!card) return null;
  const full = [...trick, { seat, card }];
  const winner = full.length === count ? winning(full, trump).seat : -1;
  const broke = card.suit === trump && !game.broken;
  const next: Game = {
    ...game,
    players: game.players.map((p, i) => (i === seat ? { ...p, hand: hand.filter((c) => c !== card) } : p)),
    played: [...played, { seat, card }],
    tricks: game.tricks.map((n, i) => n + (i === winner ? 1 : 0)),
    broken: game.broken || broke,
    turn: winner >= 0 ? winner : (seat + 1) % count,
  };
  const last: LastMove = { seat, kind: 'play', card, winner, broke };
  if (next.players.some((p) => p.hand.length)) return { game: next, last, scores: null };
  const scores = scoreRound(next, next.totals.length);
  return { game: { ...next, totals: next.totals.map((t, i) => t + scores[i].points), phase: next.round >= next.rounds ? 'matchEnd' : 'roundEnd' }, last, scores };
}

/** Sırası gelenin hamlesi; kurala uymuyorsa null. Hamle başka telefondan gelebilir, biçimine güvenilmez. */
export function applyMove(game: Game, move: Move): Result | null {
  const { phase, turn: seat } = game;
  if (move?.type === 'call' && phase === 'bid') return call(game, move.value);
  if (move?.type === 'play' && phase === 'playing') return play(game, move.cardId);
  if (move?.type === 'trump' && phase === 'trump') {
    if (!SUITS.includes(move.suit)) return null;
    return { game: { ...game, trump: move.suit, phase: game.mode === 'gommeli' ? 'bury' : 'playing' }, last: { seat, kind: 'trump', suit: move.suit }, scores: null };
  }
  if (move?.type === 'bury' && phase === 'bury') {
    const ids = Array.isArray(move.cards) ? move.cards : [];
    const hand = game.players[seat].hand;
    const buried = hand.filter((c) => ids.includes(c.id));
    if (ids.length !== KITTY || buried.length !== KITTY) return null;
    const players = game.players.map((p, i) => (i === seat ? { ...p, hand: hand.filter((c) => !buried.includes(c)) } : p));
    return { game: { ...game, players, buried, taken: [], phase: 'playing' }, last: { seat, kind: 'bury' }, scores: null };
  }
  return null;
}

export const allCards = (game: Game) => [...game.kitty, ...game.buried, ...game.players.flatMap((p) => p.hand), ...game.played.map((p) => p.card)];
