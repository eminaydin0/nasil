import type { Card, Suit } from '../dostKazigi/types.ts';

export type { Card, Suit };
export type Level = 'acemi' | 'usta';
export type Phase = 'menu' | 'playing' | 'roundEnd' | 'matchEnd';

export type Player = { name: string; isBot: boolean; hand: Card[] };
/** Teklide herkes kendi takımıdır; eşlide karşılıklı oturanlar ortaktır (engine: teamOf). */
export type Team = { won: Card[]; pistis: number[]; total: number };

export type Game = {
  phase: Phase;
  players: Player[]; // index + 1 = sıradaki
  teams: Team[];
  deck: Card[];
  center: Card[]; // son kart en üsttedir
  hidden: number; // ortanın altında hâlâ kapalı duran kart sayısı (el başında 3)
  seen: Card[]; // herkesin gördüğü kartlar: açık başlayan kart ve oynananlar
  found?: { seat: number; cards: Card[] } | null; // bu elde kapalı kartları alan koltuk ve o kartlar; yalnız o görür
  dealer: number;
  turn: number;
  round: number;
  target: number;
  lastTaker: number; // ortayı son alan takım; el sonunda kalan kartlar ona gider (-1: henüz alan yok)
};

/** Oynanmış hamlenin özeti: uçuş animasyonu ve bildirim bundan çizilir. */
export type LastMove = {
  seat: number;
  card: Card;
  kind: 'drop' | 'take' | 'pisti';
  found?: number; // alınanların kaçı kapalıydı
  count: number; // alınan kart sayısı (oynanan dahil); drop'ta 0
  points: number; // pişti puanı: 0, 10 ya da 20
  dealt: boolean; // bu hamleden sonra yeni kart dağıtıldı mı
  sweep: number; // el bitti, ortada kalan kartları alan takım (-1: yok)
};

export type RoundScore = { cards: number; most: number; aces: number; jacks: number; clubTwo: number; diamondTen: number; pisti: number; sum: number };

/** Bir oyuncunun masada görebildiği: başkasının eli, deste ve toplanan kartlar yok, yalnız sayıları var. */
export type ViewPlayer = Player & { handCount: number; away: boolean };
export type ViewTeam = { cards: number; pistis: number[]; total: number };
export type View = {
  phase: Phase;
  players: ViewPlayer[];
  teams: ViewTeam[];
  center: Card[]; // yalnız açık kartlar
  hidden: number;
  seen: Card[];
  found: Card[]; // ortadan aldığın kapalı kartlar; başkası aldıysa boş
  deckCount: number;
  dealer: number;
  turn: number;
  round: number;
  target: number;
  me: number;
  match: number;
  seq: number;
  last: LastMove | null;
  history: RoundScore[][]; // biten eller: [el][takım]
};
