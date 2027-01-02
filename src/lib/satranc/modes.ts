import type { Color, Mode, Odds, Side, Table } from './types';

/** Oyun modları: kurallar hep aynı satranç, yalnız başlangıç dizilişi değişir. Her iki tarafta da şah bulunur. */
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const PAWNS = 'PPPPPPPP';

/** icons: mod kartındaki dört kare; küçük harf siyah taş */
export const MODES: { id: Mode; label: string; note: string; icons: string }[] = [
  { id: 'klasik', label: 'Klasik', note: 'Bildiğin satranç, bütün taşlarla.', icons: 'RNQK' },
  { id: 'piyon', label: 'Piyon Savaşı', note: 'Yalnız şah ve piyonlar. Son sıraya ilk varan veziri kapar.', icons: 'PKPP' },
  { id: 'vezir', label: 'Çifte Vezir', note: 'İki vezir, sekiz piyon. Açık hatlar tehlikeli.', icons: 'QKQP' },
  { id: 'at', label: 'At Sürüsü', note: 'Dört at, sekiz piyon. Çatallara dikkat.', icons: 'NNKN' },
  { id: 'ordu', label: 'Vezire Karşı Ordu', note: 'Vezir ve üç piyona karşı iki at ve sekiz piyon.', icons: 'QPnp' },
  { id: 'karisik', label: 'Karışık', note: 'Arka sıra her oyunda yeniden dizilir. Ezber işlemez.', icons: 'BKNR' },
];
export const modeOf = (mode: Mode) => MODES.find((m) => m.id === mode) ?? MODES[0];

// Beyazın ve siyahın arka sırası ile piyonları (beyaz harflerle yazılır)
const SETUPS: Record<Exclude<Mode, 'klasik' | 'karisik'>, { w: [string, string]; b: [string, string] }> = {
  piyon: { w: ['4K3', PAWNS], b: ['4K3', PAWNS] },
  vezir: { w: ['3QKQ2', PAWNS], b: ['3QKQ2', PAWNS] },
  at: { w: ['1NN1KNN1', PAWNS], b: ['1NN1KNN1', PAWNS] },
  // Bilgisayar kendisiyle oynatılarak dengelendi: tek vezir, atsız orduyu hep yeniyor; piyonsuz vezir iki atlı orduya hep yeniliyordu
  ordu: { w: ['3QK3', '3PPP2'], b: ['1N2K1N1', PAWNS] },
};

/** Arka sırayı karar: filler ayrı renk karelerde, iki tarafta aynı. Rok yoktur. */
export function shuffledRank(seed: number): string {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  const pick = (n: number) => {
    s = (s * 16807) % 2147483647;
    return Math.floor((s / 2147483647) * n);
  };
  pick(1);
  const rank: string[] = Array(8).fill('');
  rank[pick(4) * 2] = 'B';
  rank[pick(4) * 2 + 1] = 'B';
  for (const piece of 'QNNRRK') {
    const free = rank.flatMap((p, i) => (p ? [] : [i]));
    rank[free[pick(free.length)]] = piece;
  }
  return rank.join('');
}

export const hasOdds = (mode: Mode) => mode === 'klasik' || mode === 'karisik';

/** weak: avans veren taraf; taşı eksik başlar. */
export function startFen(mode: Mode, { seed = 1, odds = 'yok', weak = 'b' }: { seed?: number; odds?: Odds; weak?: Color } = {}): string {
  const rank = mode === 'karisik' ? shuffledRank(seed) : 'RNBQKBNR';
  const setup = mode === 'klasik' || mode === 'karisik' ? { w: [rank, PAWNS], b: [rank, PAWNS] } : SETUPS[mode];
  let castle = mode === 'klasik' ? 'KQkq' : '-';
  const back = { w: setup.w[0], b: setup.b[0] };
  if (odds !== 'yok' && hasOdds(mode)) {
    back[weak] = back[weak].replace(odds === 'vezir' ? 'Q' : 'R', '1');
    if (odds === 'kale') castle = castle.replace(weak === 'w' ? 'Q' : 'q', '');
  }
  return `${back.b.toLowerCase()}/${setup.b[1].toLowerCase()}/8/8/8/8/${setup.w[1]}/${back.w} w ${castle} - 0 1`;
}

const weakSide = (host: Side | Color): Color => (host === 'b' ? 'w' : 'b'); // avansı hep bilgisayar verir
/** Masada görünen diziliş: oyun başlamadıysa seçilen modun önizlemesi */
export const boardFen = (t: Table) => (t.phase === 'menu' ? startFen(t.mode, { seed: 7, odds: t.guest ? 'yok' : t.odds, weak: weakSide(t.side) }) : t.fen);
export const fenForStart = (t: Table, host: Color, seed: number) => startFen(t.mode, { seed, odds: t.guest ? 'yok' : t.odds, weak: weakSide(host) });
