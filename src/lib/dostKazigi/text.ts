/** Türkçe cümleler: kart adı, ek uyumu, hamle duyurusu. */
import { cardPoints } from './engine.ts';
import type { Card, LastMove, Suit, View } from './types.ts';

export const SUIT_NAMES: Record<Suit, string> = { S: 'Maça', H: 'Kupa', D: 'Karo', C: 'Sinek' };
const FIGURES: Record<number, [string, string]> = { 1: ['A', 'As'], 11: ['J', 'Vale'], 12: ['Q', 'Kız'], 13: ['K', 'Kral'] };

export const rankLabel = ({ rank }: Card) => FIGURES[rank]?.[0] ?? String(rank);
export const cardName = (card: Card) => `${SUIT_NAMES[card.suit]} ${FIGURES[card.rank]?.[1] ?? card.rank}`;
export const cardLabel = (card: Card) => `${cardName(card)}, ${cardPoints(card)} puan`;

// Rakamla biten adlar okunuşuna göre ek alır: "Oyuncu 2'ye", "Oyuncu 3'e"
const DIGITS = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
function sound(name: string) {
  const spoken = name.trim().toLocaleLowerCase('tr').replace(/\d$/, (d) => DIGITS[Number(d)]).replace(/[^\p{L}]+$/u, '');
  const vowels = spoken.normalize('NFC').match(/[aeıioöuüâîû]/g);
  return { back: /[aıouâû]/.test(vowels?.at(-1) ?? 'e'), open: /[aeıioöuüâîû]$/.test(spoken), hard: /[fstkçşhp]$/.test(spoken) };
}

/** Kime: Ayşe'ye, Mehmet'e */
export function toWhom(name: string) {
  const { back, open } = sound(name);
  return `${name}'${open ? 'y' : ''}${back ? 'a' : 'e'}`;
}
/** Kimde: Ayşe'de, Mehmet'te */
export function atWhom(name: string) {
  const { back, hard } = sound(name);
  return `${name}'${hard ? 't' : 'd'}${back ? 'a' : 'e'}`;
}

/** "Ayşe, Mehmet'e 60 puan kazık attı!" — izleyen oyuncuya göre "Sen" / "sana" */
export function moveText({ players, me }: Pick<View, 'players' | 'me'>, last: LastMove) {
  const mine = last.seat === me;
  const who = mine ? 'Sen' : players[last.seat].name;
  if (last.kind === 'discard') return `${who} ortaya ${cardName(last.cards[0])} ${mine ? 'attın' : 'attı'}.`;
  const whom = last.target === me ? 'sana' : toWhom(players[last.target].name);
  return `${who}, ${whom} ${last.points} puan kazık ${mine ? 'attın' : 'attı'}!`;
}
