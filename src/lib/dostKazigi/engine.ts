/**
 * Dost Kazığı kuralları: saf fonksiyonlar. React, zamanlayıcı ve rastgelelik yok; karılmış deste dışarıdan gelir.
 */
import { CENTER_SIZE, HAND_SIZE, MAX_PLAYERS, MIN_PLAYERS } from './config.ts';
import type { Card, Game, LastMove, Move, Player, Suit } from './types.ts';

const SUITS: Suit[] = ['S', 'H', 'D', 'C'];

export const createDeck = (): Card[] => SUITS.flatMap((suit) => Array.from({ length: 13 }, (_, i) => ({ id: `${suit}${i + 1}`, suit, rank: i + 1 })));

export function cardPoints({ rank }: Card): number {
  if (rank === 3) return 30;
  if (rank === 11) return 20;
  if (rank === 1 || rank >= 12) return 10;
  return rank;
}
export const sumPoints = (cards: Card[]) => cards.reduce((sum, card) => sum + cardPoints(card), 0);
export const topOf = (pile: Card[]): Card | undefined => pile[pile.length - 1];
/** Ortadan bu sayıyla alınacak kartlar: yan yana açık duranlar, sonra ortaya atılan yığının üstündekiler. */
export function centerMatches({ open, center }: Pick<Game, 'open' | 'center'>, rank: number): Card[] {
  return [...open.filter((card) => card.rank === rank), ...(topOf(center)?.rank === rank ? topRun(center) : [])];
}
/** Yığının üstünde aynı sayıdan art arda duran kartlar (alttan üste). */
export function topRun(pile: Card[]): Card[] {
  let from = pile.length;
  while (from > 0 && pile[from - 1].rank === pile[pile.length - 1].rank) from -= 1;
  return pile.slice(from);
}

export const emptyGame = (): Game => ({ phase: 'menu', players: [], deck: [], open: [], center: [], dealer: 0, turn: 0, round: 0, maxRounds: 1 });

/** Herkese desteden 4'er kart verir. */
function deal(players: Player[], deck: Card[]) {
  return {
    players: players.map((player, i) => ({ ...player, hand: deck.slice(i * HAND_SIZE, (i + 1) * HAND_SIZE) })),
    deck: deck.slice(players.length * HAND_SIZE),
  };
}

function startRound(game: Game, deck: Card[], dealer: number, round: number): Game {
  const dealt = deal(game.players.map((player) => ({ ...player, pile: [] })), deck.slice(CENTER_SIZE));
  return { ...game, ...dealt, phase: 'playing', open: deck.slice(0, CENTER_SIZE), center: [], dealer, turn: (dealer + 1) % game.players.length, round };
}

export function startMatch({ players, maxRounds, deck, dealer }: { players: { name: string; isBot: boolean }[]; maxRounds: number; deck: Card[]; dealer: number }): Game {
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) throw new Error(`Oyuncu sayısı ${players.length} olamaz`);
  const seated = players.map(({ name, isBot }, id) => ({ id, name, isBot, hand: [], pile: [], total: 0 }));
  return startRound({ ...emptyGame(), players: seated, maxRounds }, deck, dealer, 1);
}

/** Yeni tur: puanlar kalır, dağıtıcılık sağdakine geçer. */
export function nextRound(game: Game, deck: Card[]): Game {
  if (game.phase !== 'roundEnd') return game;
  return startRound(game, deck, (game.dealer + 1) % game.players.length, game.round + 1);
}

/** Sıradaki oyuncunun hamleleri: önce kazıklar, hiçbir kart eşleşmiyorsa ortaya atış. */
export function getLegalMoves(game: Pick<Game, 'phase' | 'turn' | 'open' | 'center' | 'players'>): Move[] {
  const { players, turn } = game;
  if (game.phase !== 'playing') return [];
  const hand = players[turn].hand;
  const rivals = players.map((_, i) => i).filter((i) => i !== turn);
  const moves: Move[] = [];
  for (const card of hand) {
    if (centerMatches(game, card.rank).length) for (const target of rivals) moves.push({ type: 'center', cardId: card.id, target });
    // Kaynak oyuncunun kendi yığını da olabilir; hedef her zaman bir rakiptir
    players.forEach((player, source) => {
      if (topOf(player.pile)?.rank === card.rank) for (const target of rivals) moves.push({ type: 'pile', cardId: card.id, source, target });
    });
  }
  return moves.length ? moves : hand.map((card) => ({ type: 'discard', cardId: card.id }));
}

export function sameMove(a: Move, b: Move): boolean {
  if (a.cardId !== b.cardId) return false;
  if (a.type === 'center') return b.type === 'center' && a.target === b.target;
  if (a.type === 'pile') return b.type === 'pile' && a.source === b.source && a.target === b.target;
  return b.type === 'discard';
}

/** Geçerli hamleyi uygular ve özetini verir; kurala uymayan hamlede null. */
export function playMove(game: Game, move: Move): { game: Game; last: LastMove } | null {
  if (!getLegalMoves(game).some((legal) => sameMove(legal, move))) return null;
  const { turn } = game;
  const count = game.players.length;
  const card = game.players[turn].hand.find((c) => c.id === move.cardId)!;

  // Kartları taşı
  let { open, center } = game;
  let taken: Card[] = [];
  let source = -1;
  let target = -1;
  let kind: LastMove['kind'] = 'discard';
  if (move.type === 'center') {
    ({ target } = move);
    kind = 'center';
    taken = centerMatches(game, card.rank);
    open = open.filter((c) => !taken.includes(c));
    center = center.filter((c) => !taken.includes(c));
  } else if (move.type === 'pile') {
    ({ target } = move);
    kind = move.source === target ? 'stay' : 'carry';
    if (kind === 'carry') {
      source = move.source;
      taken = topRun(game.players[source].pile);
    }
  } else {
    center = [...center, card];
  }
  const cards = [...taken, card];
  let players = game.players.map((player, i) => {
    const hand = i === turn ? player.hand.filter((c) => c.id !== card.id) : player.hand;
    const pile = i === target ? [...player.pile, ...cards] : i === source ? player.pile.slice(0, -taken.length) : player.pile;
    return { ...player, hand, pile };
  });

  // Sırayı ilerlet, eller boşsa dağıt, deste de boşsa puanla
  let { deck, phase } = game;
  let dealt = false;
  if (players.every((player) => !player.hand.length)) {
    if (deck.length) {
      ({ players, deck } = deal(players, deck));
      dealt = true;
    } else {
      players = players.map((player) => ({ ...player, total: player.total + sumPoints(player.pile) }));
      phase = game.round >= game.maxRounds ? 'matchEnd' : 'roundEnd';
    }
  }
  return {
    game: { ...game, phase, players, open, center, deck, turn: (turn + 1) % count },
    last: { seat: turn, target, kind, cards, points: sumPoints(cards), dealt },
  };
}

/** Hamleyi uygular; kurala uymayan hamlede aynı oyunu geri verir. */
export const applyMove = (game: Game, move: Move): Game => playMove(game, move)?.game ?? game;

/** Oyuncunun o anki maç puanı: biten turlar + önündeki yığın. */
export function livePoints(phase: Game['phase'], player: Pick<Player, 'total' | 'pile'>) {
  return phase === 'playing' ? player.total + sumPoints(player.pile) : player.total;
}

export type Standing = { seat: number; name: string; round: number; total: number; best: boolean; worst: boolean };

/** Adisyon sırası: en az puan üstte. Eşitlik paylaşılır; herkes eşitse sonuncu yoktur. */
export function standings(players: Player[]): Standing[] {
  const totals = players.map((p) => p.total);
  const best = Math.min(...totals);
  const worst = Math.max(...totals);
  return players
    .map((p, seat) => ({ seat, name: p.name, round: sumPoints(p.pile), total: p.total, best: p.total === best, worst: p.total === worst && worst !== best }))
    .sort((a, b) => a.total - b.total || a.seat - b.seat);
}

export const allCards = (game: Game) => [...game.deck, ...game.open, ...game.center, ...game.players.flatMap((p) => [...p.hand, ...p.pile])];
