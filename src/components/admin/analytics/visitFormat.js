import { Monitor, Smartphone, Tablet } from 'lucide-react';
import { resolvePageLabel } from '../../../utils/analytics';
import { SITE_TOOLS } from '../../../constants/tools';
import { dayKey } from '../../../lib/visits';

/** Ziyaretlerin okunur adları (Özet, Nereye girildi, Kim girdi). */

const TOOL_LABELS = Object.fromEntries(SITE_TOOLS.map((t) => [t.link, t.title]));
export const pageLabel = (path, games) => resolvePageLabel(path, games, TOOL_LABELS);

export const DEVICES = {
  desktop: { label: 'Bilgisayar', icon: Monitor },
  mobile: { label: 'Telefon', icon: Smartphone },
  tablet: { label: 'Tablet', icon: Tablet },
};

export const whoOf = (visit) =>
  visit.userEmail || (visit.userId ? `Üye ${visit.userId.slice(0, 8)}` : `Ziyaretçi ${visit.id.slice(-4).toUpperCase()}`);

export const clock = (at) =>
  new Date(at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });

export function dayLabel(at) {
  const key = dayKey(at);
  if (key === dayKey(Date.now())) return 'Bugün';
  if (key === dayKey(Date.now() - 86400000)) return 'Dün';
  return new Date(at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' });
}
