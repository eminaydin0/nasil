export type Suit = 'S' | 'H' | 'D' | 'C';

/** rank: 1=As, 11=Vale, 12=Kız, 13=Papaz */
export type Card = { id: string; suit: Suit; rank: number };

export type Player = { id: number; name: string; isBot: boolean; hand: Card[]; pile: Card[]; total: number };

export type Phase = 'menu' | 'playing' | 'roundEnd' | 'matchEnd';

export type Game = {
  phase: Phase;
  players: Player[]; // index + 1 = sağdaki, yani sıradaki
  deck: Card[];
  open: Card[]; // tur başında ortaya yan yana açılan kartlar; hepsi eşleşir, alınan eksilir
  center: Card[]; // ortaya atılan kartların yığını, boş başlar; son kart en üsttedir, yalnız o eşleşir
  dealer: number;
  turn: number;
  round: number;
  maxRounds: number;
};

/**
 * center: ortadaki eşleşen kartlar (açık duranlar ve yığının üstü) + eldeki kart hedef rakibe gider.
 * pile: source === target ise kart orada kalır; farklıysa kaynağın üstündeki eşleşen kartlar da hedefe taşınır.
 *       Kaynak hamleyi yapanın kendi yığını olabilir, hedef olamaz.
 * discard: eşleşme yok, kart ortaya atılır.
 */
export type Move =
  | { type: 'center'; cardId: string; target: number }
  | { type: 'pile'; cardId: string; source: number; target: number }
  | { type: 'discard'; cardId: string };

/** Oynanmış hamlenin özeti: uçuş animasyonu ve bildirim bundan çizilir. */
export type LastMove = {
  seat: number;
  target: number; // discard'da -1: kart ortaya gitti
  kind: 'center' | 'stay' | 'carry' | 'discard';
  cards: Card[]; // yığına konma sırasıyla; son kart her zaman elden gelendir
  points: number;
  dealt: boolean; // bu hamleden sonra yeni kart dağıtıldı mı
};

/** Bir oyuncunun masada görebildiği: başkasının eli ve deste yok, yalnız sayıları var. */
export type ViewPlayer = Player & { handCount: number; away: boolean };
export type View = Omit<Game, 'deck' | 'players'> & {
  players: ViewPlayer[];
  deckCount: number;
  me: number;
  match: number;
  seq: number;
  last: LastMove | null;
  history: number[][]; // biten turların puanları: [tur][koltuk]
};
