/** Bot. Yalnız kendi görünümünü (View) alır: rakip elleri, deste ve başkasının aldığı kapalı kartlar orada yoktur. */
import { cardValue, topOf } from './engine.ts';
import type { Card, Level, View } from './types.ts';

const JACK = 11;

/**
 * Usta: çıkan kartları sayar. Alabiliyorsa alır (pişti önce), Valeyi değecek yığına saklar;
 * atarken rakibin elinde eşi kalmamış kartı seçer. Acemi: eşleşeni alır, gerisini rastgele atar.
 */
export function chooseCard(view: View, level: Level = 'usta', random: () => number = Math.random): string {
  const { center, hidden, seen } = view;
  const hand = view.players[view.turn].hand;
  const top = topOf(center);
  const pile = center.length + hidden;
  const pick = (cards: Card[]) => cards[Math.floor(random() * cards.length)].id;

  const match = top ? hand.filter((card) => card.rank === top.rank) : [];
  if (match.length) return (match.find((card) => card.rank !== JACK) ?? match[0]).id;

  const jacks = hand.filter((card) => card.rank === JACK);
  const rest = hand.filter((card) => card.rank !== JACK);
  if (level === 'acemi') {
    if (top && jacks.length) return jacks[0].id;
    return pick(rest.length ? rest : hand);
  }

  // Vale: yığın kalabalıksa, içinde puan varsa ya da elde başka kart kalmadıysa
  const worth = center.reduce((sum, card) => sum + cardValue(card), 0);
  if (top && jacks.length && (pile >= 4 || worth >= 2 || !rest.length || (pile >= 2 && view.deckCount === 0))) return jacks[0].id;
  if (!rest.length) return jacks[0].id;

  // Atılacak kart: rakipte eşi kalma ihtimali en düşük olan, puanlı kartlar en sona
  const known = [...seen, ...view.found, ...hand];
  const rated = rest.map((card) => {
    const unseen = 4 - known.filter((c) => c.rank === card.rank).length;
    // Boş ortaya atılan kart piştiye açıktır: görülmemiş eşi olan kart iki kat tehlikelidir
    const risk = unseen * (top ? 1 : 2);
    return { card, cost: risk * 10 + cardValue(card) * 14 + random() };
  });
  return rated.reduce((best, next) => (next.cost < best.cost ? next : best)).card.id;
}
