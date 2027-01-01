/** Bot. Yalnız kendi görünümünü (View) alır: rakip elleri ve deste orada yoktur. */
import { cardPoints, centerMatches, getLegalMoves, livePoints, sumPoints, topRun } from './engine.ts';
import type { Move, View } from './types.ts';

export function chooseMove(view: View): Move {
  const { players, turn, phase } = view;
  const moves = getLegalMoves(view);
  const cards = new Map(players[turn].hand.map((card) => [card.id, card]));
  const score = players.map((p) => livePoints(phase, p));
  const lowest = Math.min(...score.filter((_, i) => i !== turn));

  const rated = moves.map((move) => {
    const card = cards.get(move.cardId)!;
    const own = cardPoints(card);
    // Ortaya atılan kart üstüne kazık yenebilir: en ucuz kart gider
    if (move.type === 'discard') return { move, gain: -own, rival: 0 };
    if (move.type === 'center') return { move, gain: own + sumPoints(centerMatches(view, card.rank)), rival: score[move.target] };
    if (move.source === move.target) return { move, gain: own, rival: score[move.target] };
    // Taşıma: puanı en düşük rakipten alınan kartlar onu rahatlatır, kazançtan düşülür
    const taken = sumPoints(topRun(players[move.source].pile));
    // Kendi önünden alınan kart ise botun kendi cezasını düşürür
    if (move.source === turn) return { move, gain: own + taken * 2, rival: score[move.target] };
    const relief = score[move.source] === lowest ? taken : 0;
    return { move, gain: own + taken - relief, rival: score[move.target] };
  });
  // En çok puan ekleyen; eşitse puanı en düşük rakibe
  return rated.reduce((best, next) => (next.gain > best.gain || (next.gain === best.gain && next.rival < best.rival) ? next : best)).move;
}
