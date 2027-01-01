import type { LastMove, Level, Mode } from './types.ts';

export const MODES: { id: Mode; label: string; note: string }[] = [
  { id: 'ihaleli', label: 'İhaleli', note: '4 kişi, herkes tek' },
  { id: 'esli', label: 'Eşli', note: '4 kişi, ikişer ortak' },
  { id: 'koz', label: 'Koz maça', note: 'İhale yok, 4 kişi' },
  { id: 'gommeli', label: 'Gömmeli', note: '3 kişi, yerde 4 kart' },
];
export const ROUNDS = [3, 5, 11];
export const LEVELS: { id: Level; label: string }[] = [
  { id: 'acemi', label: 'Acemi' },
  { id: 'usta', label: 'Usta' },
];
export const MIN_BID = 4;
export const KITTY = 4;
export const sizeOf = (mode: Mode) => (mode === 'gommeli' ? 3 : 4);
/** Kişi başına kart; aynı zamanda turdaki el sayısı ve en yüksek ihale */
export const handSize = (mode: Mode) => (mode === 'gommeli' ? 16 : 13);

/** Süreler (ms) */
export const TIMING = {
  botMin: 350,
  botMax: 800,
  flight: 360,
  hold: 800, // biten el toplanmadan önce kim aldı görünsün
  sweep: 440,
  call: 350,
  trump: 1700, // koz duyurusu
  take: 900, // yerdeki kartlar ele gelir
  bury: 500,
  passed: 2200, // herkes pas: duyuru okunsun, sonra yeniden dağıt
  dealGap: 26,
  over: 700, // adisyon gelmeden önce
  offline: 8000, // bağlantısı kopanın yerine bot bu kadar bekleyip oynar
  idle: 30000, // masayı kurana "bot geçsin" düğmesi bu kadar sonra çıkar
};

export const dealMs = (cards: number) => TIMING.dealGap * cards + TIMING.flight;

/** Hamlenin masada oynatılması; last yoksa dağıtım. Bot bundan sonra düşünmeye başlar. */
export function moveMs(last: LastMove | null, mode: Mode) {
  if (!last) return dealMs(52);
  if (last.kind === 'play') return TIMING.flight + (last.winner >= 0 ? TIMING.hold + TIMING.sweep : 0);
  if (last.kind === 'call') return last.won >= 0 && mode === 'gommeli' ? TIMING.take : TIMING.call;
  return TIMING[last.kind];
}
