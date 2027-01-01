import type { Color, PieceSymbol, Square } from 'chess.js';

export type { Color, PieceSymbol, Square };
export type Level = 'acemi' | 'orta' | 'usta';
export type Side = Color | 'sans'; // sans: renk kurayla
export type Reason = 'mat' | 'pat' | 'tekrar' | 'elli' | 'yetersiz' | 'terk' | 'anlasma';
export type Result = { winner: Color | null; reason: Reason };
export type Person = { id: string; name: string };

/** Masanın tamamı; satrançta gizli bilgi olmadığı için iki oyuncuya da aynısı gider. */
export type Table = {
  phase: 'menu' | 'playing' | 'over';
  match: number; // her yeni oyunda değişir
  moves: string[]; // e2e4, e7e8q
  hostColor: Color;
  result: Result | null;
  draw: Color | null; // beraberlik teklif eden
  takeback: number; // kaç kez geri alındı
  // ayarlar
  side: Side;
  level: Level;
  host: Person;
  guest: Person | null;
  away: boolean; // misafirin yerine bilgisayar oynuyor
  room: string | null;
};
