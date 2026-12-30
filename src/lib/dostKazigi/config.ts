import type { LastMove } from './types.ts';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
export const ROUND_OPTIONS = [1, 3, 5, 7, 10];
export const CENTER_SIZE = 4;
export const HAND_SIZE = 4;
export const BOT_NAMES = ['Ayşe', 'Mehmet', 'Hüseyin', 'Fatma', 'Kemal', 'Nermin']; // fazlası, masada adaşı olan botun yerine

/** Bu puandan düşük kazıkta masa sarsılmaz, yalnız puan yükselir. */
export const BIG_KAZIK = 30;

/** Süreler (ms) */
export const TIMING = {
  botMin: 700,
  botMax: 1200,
  reveal: 320, // rakibin kartı elinden kalkıp açılır
  hold: 260, // açık kart bu kadar görünür, sonra uçar
  flight: 350,
  flightGap: 140, // aynı hamlede ikinci kartın gecikmesi
  dealGap: 60,
  shake: 400,
  banner: 1200,
  offline: 8000, // bağlantısı kopanın yerine bot bu kadar bekleyip oynar
  idle: 25000, // masayı kurana "bot geçsin" düğmesi bu kadar sonra çıkar
};

export const revealMs = TIMING.reveal + TIMING.hold;
/** Hamlenin uçuş süresi. revealed: kart rakibin elinden çıkıyor, önce açılıp gösterilir. */
export const flightMs = (cards: number, revealed = false) => (revealed ? revealMs : 0) + TIMING.flight + TIMING.flightGap * (cards - 1);
export const dealMs = (cards: number) => TIMING.dealGap * cards + TIMING.flight;

/** Kartlar yerine oturduktan sonra tıklamanın kapalı kaldığı süre */
export function landingMs(last: LastMove, players: number) {
  const shake = last.kind !== 'discard' && last.points >= BIG_KAZIK ? TIMING.shake : 0;
  return Math.max(shake, last.dealt ? dealMs(HAND_SIZE * players) : 0);
}
