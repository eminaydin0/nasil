import { teamOf } from '../../lib/pisti/engine';
import type { View } from '../../lib/pisti/types';

type Voice = { joined: boolean; members: { id: string; speaking: boolean }[] };

/** Koltuk sırasıyla: orada oturan şu an konuşuyor mu? */
export const talkingSeats = (voice: Voice, seats: (string | null)[] = []) => seats.map((id) => voice.joined && voice.members.some((m) => m.id === id && m.speaking));

/** Üst şeritteki durum: kaçıncı el ve maç puanı (önce bakanın takımı). Dar ekranda iki satır olur, genişte satır sonu boşluğa döner. */
export function statusText({ round, teams, me, target }: View) {
  const mine = teamOf(me, teams.length);
  const score = teams.length === 2 ? `${teams[mine].total}-${teams[1 - mine].total}` : `${teams[mine].total} puan`;
  return `El ${round} · ${score},\nhedef ${target}`;
}
