import type { Color, PieceSymbol, Square } from 'chess.js';

export type { Color, PieceSymbol, Square };
export type Level = 'acemi' | 'orta' | 'usta';
export type Side = Color | 'sans'; // sans: renk kurayla
export type Mode = 'klasik' | 'piyon' | 'vezir' | 'at' | 'ordu' | 'karisik';
export type Odds = 'yok' | 'kale' | 'vezir'; // bilgisayarın eksik başladığı taş
export type Reason = 'mat' | 'pat' | 'tekrar' | 'elli' | 'yetersiz' | 'terk' | 'anlasma';
export type Result = { winner: Color | null; reason: Reason };
export type Person = { id: string; name: string };

/** Masanın tamamı; satrançta gizli bilgi olmadığı için iki oyuncuya da aynısı gider. */
export type Table = {
  phase: 'menu' | 'playing' | 'over';
  match: number; // her yeni oyunda değişir
  fen: string; // bu oyunun başlangıç dizilişi
  moves: string[]; // e2e4, e7e8q
  hostColor: Color;
  result: Result | null;
  draw: Color | null; // beraberlik teklif eden
  takeback: number; // kaç kez geri alındı
  // ayarlar
  mode: Mode;
  odds: Odds;
  side: Side;
  level: Level;
  host: Person;
  guest: Person | null;
  away: boolean; // misafirin yerine bilgisayar oynuyor
  room: string | null;
};
