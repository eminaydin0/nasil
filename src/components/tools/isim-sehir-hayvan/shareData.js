import { leaders, playerTotal } from '../../../lib/isimSehirHayvan';
import { gameHighlight, seatName } from '../../../lib/ishGame';

export const ISH_PATH = '/araclar/isim-sehir-hayvan';

/** Skor paylaşımı (ShareSheet verisi): sıralama ve varsa gecenin en çok güldüren cevabı. */
export function ishShareData(table) {
  const { players, rounds, phase } = table;
  const lead = leaders(rounds, players);
  const ranked = players
    .map((player, i) => ({ id: player.id, name: seatName(player, i), total: playerTotal(rounds, player.id), color: i }))
    .sort((a, b) => b.total - a.total);
  const winners = ranked.filter((p) => lead.includes(p.id)).map((p) => p.name);
  const best = gameHighlight(rounds);
  return {
    tool: 'İsim Şehir Hayvan',
    path: ISH_PATH,
    heading: winners.length === 1 ? `${winners[0]} ${phase === 'over' ? 'kazandı' : 'önde'}` : 'Skor',
    sub: `${rounds.length} harf: ${rounds.map((r) => r.letter).join(' ')}`,
    rows: ranked.map((p) => ({ name: p.name, value: p.total, lead: lead.includes(p.id), color: p.color })),
    highlight: best ? { label: 'Gecenin cevabı', text: best.answer, meta: `${best.cat} · ${best.who}` } : null,
  };
}
