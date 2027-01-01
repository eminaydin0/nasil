/**
 * Pişti kuralları: saf fonksiyonlar. React, zamanlayıcı ve rastgelelik yok; karılmış deste dışarıdan gelir.
 */
import { CENTER_SIZE, HAND_SIZE, JACK_PISTI_POINTS, PISTI_POINTS, SIZES } from './config.ts';
import type { Card, Game, LastMove, Player, RoundScore, Suit, Team } from './types.ts';

const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
const JACK = 11;

export const createDeck = (): Card[] => SUITS.flatMap((suit) => Array.from({ length: 13 }, (_, i) => ({ id: `${suit}${i + 1}`, suit, rank: i + 1 })));
/** Koltuğun takımı: tekli oyunda takım sayısı oyuncu sayısı kadardır, eşlide iki. */
export const teamOf = (seat: number, teams = 2) => seat % teams;
export const isPaired = ({ players, teams }: { players: unknown[]; teams: unknown[] }) => players.length > teams.length;
export const topOf = (pile: Card[]): Card | undefined => pile[pile.length - 1];

/** Kartın el sonundaki değeri: Karo 10 üç, Sinek 2 iki, As ve Vale bir puan. */
export function cardValue({ id, rank }: Card): number {
  if (id === 'D10') return 3;
  if (id === 'C2') return 2;
  return rank === 1 || rank === JACK ? 1 : 0;
}

export const emptyGame = (): Game => ({ phase: 'menu', players: [], teams: [], deck: [], center: [], hidden: 0, seen: [], dealer: 0, turn: 0, round: 0, target: 101, lastTaker: -1 });

function deal(players: Player[], deck: Card[]) {
  return {
    players: players.map((player, i) => ({ ...player, hand: deck.slice(i * HAND_SIZE, (i + 1) * HAND_SIZE) })),
    deck: deck.slice(players.length * HAND_SIZE),
  };
}

function startRound(game: Game, shuffled: Card[], dealer: number, round: number): Game {
  const deck = [...shuffled];
  // Ortaya açılan kart Vale olamaz: destedeki son Vale olmayan kartla yer değiştirir
  const open = CENTER_SIZE - 1;
  if (deck[open].rank === JACK) {
    let swap = deck.length - 1;
    while (deck[swap].rank === JACK) swap -= 1;
    [deck[open], deck[swap]] = [deck[swap], deck[open]];
  }
  const center = deck.slice(0, CENTER_SIZE);
  return {
    ...game,
    ...deal(game.players, deck.slice(CENTER_SIZE)),
    teams: game.teams.map((team) => ({ ...team, won: [], pistis: [] })),
    phase: 'playing',
    center,
    hidden: open,
    seen: [center[open]],
    found: null,
    dealer,
    turn: (dealer + 1) % game.players.length,
    round,
    lastTaker: -1,
  };
}

export function startMatch({ players, pairs = players.length === 4, target, deck, dealer }: { players: { name: string; isBot: boolean }[]; pairs?: boolean; target: number; deck: Card[]; dealer: number }): Game {
  if (!SIZES.includes(players.length)) throw new Error(`Oyuncu sayısı ${players.length} olamaz`);
  if (pairs && players.length !== 4) throw new Error('Eşli oyun dört kişiliktir');
  const seated = players.map(({ name, isBot }) => ({ name, isBot, hand: [] }));
  const teams: Team[] = Array.from({ length: pairs ? 2 : players.length }, () => ({ won: [], pistis: [], total: 0 }));
  return startRound({ ...emptyGame(), players: seated, teams, target }, deck, dealer % players.length, 1);
}

/** Yeni el: puanlar kalır, dağıtıcılık sıradakine geçer. */
export function nextRound(game: Game, deck: Card[]): Game {
  if (game.phase !== 'roundEnd') return game;
  return startRound(game, deck, (game.dealer + 1) % game.players.length, game.round + 1);
}

/** Bu kart şimdi oynanırsa ne olur? */
export function outcome(center: Pick<Game, 'center'>['center'], card: Card): { kind: LastMove['kind']; points: number } {
  const top = topOf(center);
  if (!top || (card.rank !== top.rank && card.rank !== JACK)) return { kind: 'drop', points: 0 };
  // Pişti: ortada tek kart varken aynısını atmak. Tek Valenin üstüne Vale 20 puandır; Valeyle başka kartı almak pişti değildir
  if (center.length === 1 && card.rank === top.rank) return { kind: 'pisti', points: card.rank === JACK ? JACK_PISTI_POINTS : PISTI_POINTS };
  return { kind: 'take', points: 0 };
}

/** El sonu puanları. Kart sayısı eşitse "en çok kart" puanı kimseye yazılmaz. */
export function scoreRound(teams: Team[]): RoundScore[] {
  const most = Math.max(...teams.map((team) => team.won.length));
  const shared = teams.filter((team) => team.won.length === most).length > 1;
  return teams.map(({ won, pistis }) => {
    const score = {
      cards: won.length,
      most: !shared && won.length === most ? 3 : 0,
      aces: won.filter((card) => card.rank === 1).length,
      jacks: won.filter((card) => card.rank === JACK).length,
      clubTwo: won.some((card) => card.id === 'C2') ? 2 : 0,
      diamondTen: won.some((card) => card.id === 'D10') ? 3 : 0,
      pisti: pistis.reduce((sum, points) => sum + points, 0),
    };
    return { ...score, sum: score.most + score.aces + score.jacks + score.clubTwo + score.diamondTen + score.pisti };
  });
}

/** Önde olan takım; eşitlikte -1. */
export function leader(teams: { total: number }[]): number {
  const best = Math.max(...teams.map((team) => team.total));
  const first = teams.findIndex((team) => team.total === best);
  return teams.filter((team) => team.total === best).length > 1 ? -1 : first;
}

/** Kartı oynar ve özetini verir; sıradaki oyuncunun elinde olmayan kartta null. */
export function playCard(game: Game, cardId: string): { game: Game; last: LastMove; scores: RoundScore[] | null } | null {
  if (game.phase !== 'playing') return null;
  const { turn } = game;
  const card = game.players[turn].hand.find((c) => c.id === cardId);
  if (!card) return null;
  const team = teamOf(turn, game.teams.length);
  const { kind, points } = outcome(game.center, card);

  let { center, hidden, lastTaker, deck, found = null } = game;
  const buried = kind === 'drop' ? 0 : hidden;
  let phase: Game['phase'] = game.phase;
  let teams = game.teams;
  let count = 0;
  if (kind === 'drop') {
    center = [...center, card];
  } else {
    count = center.length + 1;
    teams = teams.map((t, i) => (i === team ? { ...t, won: [...t.won, ...center, card], pistis: points ? [...t.pistis, points] : t.pistis } : t));
    if (buried) found = { seat: turn, cards: center.slice(0, buried) };
    center = [];
    hidden = 0;
    lastTaker = team;
  }
  let players = game.players.map((player, i) => (i === turn ? { ...player, hand: player.hand.filter((c) => c.id !== card.id) } : player));

  // Eller boşsa dağıt; deste de boşsa ortada kalanlar son alana gider ve el puanlanır
  let dealt = false;
  let sweep = -1;
  let scores: RoundScore[] | null = null;
  if (players.every((player) => !player.hand.length)) {
    if (deck.length) {
      ({ players, deck } = deal(players, deck));
      dealt = true;
    } else {
      if (center.length && lastTaker >= 0) {
        sweep = lastTaker;
        teams = teams.map((t, i) => (i === sweep ? { ...t, won: [...t.won, ...center] } : t));
        center = [];
        hidden = 0;
      }
      scores = scoreRound(teams);
      teams = teams.map((t, i) => ({ ...t, total: t.total + scores![i].sum }));
      // Hedefe ulaşan kazanır; birden çok geçen varsa çok olan. Eşitlikte bir el daha oynanır
      phase = Math.max(...teams.map((t) => t.total)) >= game.target && leader(teams) >= 0 ? 'matchEnd' : 'roundEnd';
    }
  }
  return {
    game: { ...game, phase, players, teams, deck, center, hidden, found, lastTaker, seen: [...game.seen, card], turn: (turn + 1) % players.length },
    last: { seat: turn, card, kind, found: buried, count, points, dealt, sweep },
    scores,
  };
}

export const allCards = (game: Game) => [...game.deck, ...game.center, ...game.players.flatMap((p) => p.hand), ...game.teams.flatMap((t) => t.won)];
