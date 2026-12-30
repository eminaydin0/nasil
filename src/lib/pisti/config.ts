import type { LastMove, Level } from './types.ts';

export const SIZES = [2, 3, 4];
export const TARGETS = [51, 101, 151];
export const LEVELS: { id: Level; label: string }[] = [
  { id: 'acemi', label: 'Acemi' },
  { id: 'usta', label: 'Usta' },
];
export const HAND_SIZE = 4;
export const CENTER_SIZE = 4;
export const BOT_NAMES = ['Ayşe', 'Hüseyin', 'Mehmet', 'Fatma', 'Kemal', 'Nermin']; // fazlası, masada adaşı olan botun yerine
export const PISTI_POINTS = 10;
export const JACK_PISTI_POINTS = 20;

/** Süreler (ms) */
export const TIMING = {
  botMin: 650,
  botMax: 1150,
  flight: 380,
  hold: 520, // alınan kartlar toplanmadan önce eşleşme bu kadar görünür
  pisti: 1350, // pişti duyurusu
  sweep: 440, // kartlar alanın önüne süpürülür
  lastWait: 650, // el sonunda ortada kalanlar gitmeden önce
  dealGap: 60,
  over: 500, // adisyon gelmeden önce
  offline: 8000, // bağlantısı kopanın yerine bot bu kadar bekleyip oynar
  idle: 25000, // masayı kurana "bot geçsin" düğmesi bu kadar sonra çıkar
};

export const dealMs = (cards: number) => TIMING.dealGap * cards + TIMING.flight;

/** Hamlenin masada oynatılması: uçuş, varsa bekleme ve süpürme. */
export function moveMs(last: LastMove) {
  if (last.kind !== 'drop') return TIMING.flight + (last.kind === 'pisti' ? TIMING.pisti : TIMING.hold) + TIMING.sweep;
  return TIMING.flight + (last.sweep >= 0 ? TIMING.lastWait + TIMING.sweep : 0);
}
/** Kartlar yerine oturduktan sonra tıklamanın kapalı kaldığı süre */
export const landingMs = (last: LastMove, players: number) => (last.dealt ? dealMs(HAND_SIZE * players) : 0);
