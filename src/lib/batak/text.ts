/** Türkçe cümleler: hamle duyurusu, takım adı, sıra yönlendirmesi. */
import { SUIT_NAMES, atWhom, cardName } from '../dostKazigi/text.ts';
import { teamOf } from './engine.ts';
import type { LastMove, View } from './types.ts';

export { SUIT_NAMES, atWhom, cardName };

const list = new Intl.ListFormat('tr', { type: 'conjunction' });
type Seats = Pick<View, 'players' | 'totals' | 'me'>;

/** Takımın adı: teklide oyuncunun adı, eşlide "Sen ve Hüseyin". */
export function teamName({ players, totals, me }: Seats, team: number) {
  const names = players.flatMap((p, seat) => (teamOf(seat, totals.length) === team ? [seat === me ? 'Sen' : p.name] : []));
  return list.format(names.sort((a, b) => Number(b === 'Sen') - Number(a === 'Sen')));
}
/** Çetele başlığı: eşlide "Biz" / "Onlar". */
export function teamShort(view: Seats, team: number) {
  if (view.totals.length === view.players.length) return teamName(view, team);
  return team === teamOf(view.me, view.totals.length) ? 'Biz' : 'Onlar';
}

export function moveText({ players, me, mode, bid }: Pick<View, 'players' | 'me' | 'mode' | 'bid'>, last: LastMove) {
  const mine = last.seat === me;
  const who = mine ? 'Sen' : players[last.seat].name;
  if (last.kind === 'call') {
    if (last.won >= 0) return last.won === me ? `İhale ${bid} ile sende.` : `İhale ${bid} ile ${atWhom(players[last.won].name)}.`;
    if (!last.value) return `${who} pas ${mine ? 'dedin' : 'dedi'}.`;
    return `${who} ${last.value} ${mode === 'koz' ? 'el ' : ''}${mine ? 'dedin' : 'dedi'}.`;
  }
  if (last.kind === 'trump') return `${who} kozu ${SUIT_NAMES[last.suit].toLocaleLowerCase('tr')} ${mine ? 'seçtin' : 'seçti'}.`;
  if (last.kind === 'bury') return `${who} dört kart ${mine ? 'gömdün' : 'gömdü'}.`;
  if (last.winner >= 0) return last.winner === me ? 'Eli sen aldın.' : `Eli ${players[last.winner].name} aldı.`;
  return `${who} ${cardName(last.card)} ${mine ? 'attın' : 'attı'}.`;
}
