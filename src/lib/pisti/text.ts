/** Türkçe cümleler: hamle duyurusu, takım adı. */
import { atWhom, cardName } from '../dostKazigi/text.ts';
import { isPaired, teamOf } from './engine.ts';
import type { LastMove, View } from './types.ts';

export { atWhom, cardName };

const pair = new Intl.ListFormat('tr', { type: 'conjunction' });

/** Takımın adı: teklide oyuncunun adı, eşlide "Sen ve Hüseyin". */
export function teamName({ players, teams, me }: Pick<View, 'players' | 'teams' | 'me'>, team: number) {
  const names = players.flatMap((p, seat) => (teamOf(seat, teams.length) === team ? [seat === me ? 'Sen' : p.name] : []));
  return pair.format(names.sort((a, b) => Number(b === 'Sen') - Number(a === 'Sen')));
}
/** Çetele başlığı: eşlide "Biz" / "Onlar". */
export function teamShort(view: Pick<View, 'players' | 'teams' | 'me'>, team: number) {
  if (!isPaired(view)) return teamName(view, team);
  return team === teamOf(view.me, view.teams.length) ? 'Biz' : 'Onlar';
}

export function moveText({ players, me }: Pick<View, 'players' | 'me'>, last: LastMove) {
  const mine = last.seat === me;
  const who = mine ? 'Sen' : players[last.seat].name;
  const card = cardName(last.card);
  if (last.kind === 'pisti') return `${who} ${card} ile pişti ${mine ? 'yaptın' : 'yaptı'}: ${last.points} puan!`;
  if (last.kind === 'take') return `${who} ${card} ile ortadaki ${last.count - 1} kartı ${mine ? 'aldın' : 'aldı'}.`;
  return `${who} ${card} ${mine ? 'attın' : 'attı'}.`;
}
