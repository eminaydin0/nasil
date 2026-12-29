import { teamOf } from '../../lib/pisti/engine';
import type { View } from '../../lib/pisti/types';

/** Üst şeritteki durum: kaçıncı el ve maç puanı (önce bakanın takımı). */
export function statusText({ round, teams, me, target }: View) {
  const mine = teamOf(me);
  return `El ${round} · ${teams[mine].total}-${teams[1 - mine].total} · hedef ${target}`;
}
