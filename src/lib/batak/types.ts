import type { Card, Suit } from '../dostKazigi/types.ts';

export type { Card, Suit };
export type Level = 'acemi' | 'usta';
/** ihaleli: herkes tek. esli: karşılıklı ortak. koz: ihale yok, koz hep maça. gommeli: 3 kişi, ihaleyi alan yerdeki 4 kartı alır. */
export type Mode = 'ihaleli' | 'esli' | 'koz' | 'gommeli';
/** passed: herkes pas dedi, yeniden dağıtılacak */
export type Phase = 'menu' | 'bid' | 'passed' | 'trump' | 'bury' | 'playing' | 'roundEnd' | 'matchEnd';

export type Player = { name: string; isBot: boolean; hand: Card[] };
export type Play = { seat: number; card: Card };
export type Move = { type: 'call'; value: number } | { type: 'trump'; suit: Suit } | { type: 'bury'; cards: string[] } | { type: 'play'; cardId: string };

export type Game = {
  mode: Mode;
  phase: Phase;
  players: Player[]; // index + 1 = sıradaki
  totals: number[]; // takım puanları; eşlide iki, diğerlerinde oyuncu sayısı kadar
  calls: (number | null)[]; // koltuğun son sözü: null henüz konuşmadı, 0 pas
  bid: number; // geçerli ihale; koz maçada 0
  declarer: number; // ihalenin sahibi, yoksa -1
  trump: Suit | null;
  kitty: Card[]; // gömmelide yerdeki kapalı kartlar; ihaleyi alan alınca boşalır
  taken: string[]; // yerden alınan kartların kimlikleri; yalnız alan görür
  buried: Card[]; // gömülenler; yalnız gömen görür
  played: Play[]; // bu turda oynanan bütün kartlar; yarım kalan son bölüm ortadadır (trickOf)
  tricks: number[]; // koltuğun aldığı el sayısı
  broken: boolean; // koz düştü mü
  dealer: number;
  turn: number;
  deal: number; // kaçıncı dağıtım; herkes pas derse tur değişmez, bu artar
  round: number;
  rounds: number;
};

/** Oynanmış hamlenin özeti: animasyon ve duyuru bundan çizilir. */
export type LastMove =
  | { seat: number; kind: 'call'; value: number; won: number } // won: ihale bununla bittiyse alanın koltuğu, yoksa -1
  | { seat: number; kind: 'trump'; suit: Suit }
  | { seat: number; kind: 'bury' }
  | { seat: number; kind: 'play'; card: Card; winner: number; broke: boolean }; // winner: el tamamlandıysa alan; broke: ilk koz düştü

/** Takımın tur sonucu. said: söylediği ya da aldığı ihale; ihaleye ortak değilse 0 */
export type RoundScore = { said: number; took: number; points: number; bust: boolean };

/** Bir oyuncunun masada görebildiği. Başkasının eli, yerdeki ve gömülen kartlar yok. */
export type ViewPlayer = Player & { handCount: number; away: boolean };
export type View = Omit<Game, 'players' | 'kitty'> & {
  players: ViewPlayer[];
  kittyCount: number;
  me: number;
  match: number;
  seq: number;
  last: LastMove | null;
  history: RoundScore[][]; // biten turlar: [tur][takım]
};
