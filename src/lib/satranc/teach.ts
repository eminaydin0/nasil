import { Chess, type Move } from 'chess.js';
import { other } from './table';
import type { Color, PieceSymbol, Result, Square } from './types';

/** Oynarken öğreten metinler. */
export const NAMES: Record<PieceSymbol, string> = { p: 'piyon', n: 'at', b: 'fil', r: 'kale', q: 'vezir', k: 'şah' };
const WORTH: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
/** Belirtme hâli: "atı oyna" */
export const ACCUSATIVE: Record<PieceSymbol, string> = { p: 'piyonu', n: 'atı', b: 'fili', r: 'kaleyi', q: 'veziri', k: 'şahı' };
const THEIR: Record<PieceSymbol, string> = { p: 'piyonu', n: 'atı', b: 'fili', r: 'kalesi', q: 'veziri', k: 'şahı' };
const OBJ: Record<PieceSymbol, string> = { p: 'piyonunu', n: 'atını', b: 'filini', r: 'kaleni', q: 'vezirini', k: 'şahını' };
const cap = (s: string) => s[0].toLocaleUpperCase('tr') + s.slice(1);

const HOW: Record<PieceSymbol, string> = {
  p: 'Düz ileri gider, çaprazdan alır.',
  n: 'L çizer, taşların üstünden atlar.',
  b: 'Çapraz gider, hep aynı renk karede kalır.',
  r: 'Düz gider: ileri, geri, sağa, sola.',
  q: 'Hem düz hem çapraz, istediği kadar.',
  k: 'Her yöne bir kare. Tehdit edilen kareye giremez.',
};

/** Taş o karede alınmaya açık mı: savunmasız ya da kendinden ucuz bir taşın tehdidinde */
export function hanging(chess: Chess, square: Square): boolean {
  const piece = chess.get(square);
  if (!piece || piece.type === 'k') return false;
  const foes = chess.attackers(square, other(piece.color));
  if (!foes.length) return false;
  if (!chess.attackers(square, piece.color).length) return true;
  return foes.some((s) => WORTH[chess.get(s)!.type] < WORTH[piece.type]);
}

/** Bu hamle taşı tehlikeye mi atar? Değerinden çok kazandırıyorsa tehlike sayılmaz. */
export function isRisky(fen: string, move: Move): boolean {
  const gain = move.captured ? WORTH[move.captured] : 0;
  if (move.piece === 'k' || gain >= WORTH[move.piece]) return false;
  const next = new Chess(fen);
  next.move({ from: move.from, to: move.to, promotion: move.promotion });
  return !next.isCheckmate() && hanging(next, move.to);
}

/** Seçilen taşın nasıl gittiği, kaç yere gidebildiği; gidemiyorsa nedeni */
export function describe(chess: Chess, square: Square): string {
  const piece = chess.get(square);
  if (!piece) return '';
  const moves = chess.moves({ square, verbose: true });
  const name = cap(NAMES[piece.type]);
  if (moves.length) {
    const takes = new Set(moves.filter((m) => m.captured).map((m) => m.to)).size; // terfi aynı kareye dört hamle sayılır
    const castle = moves.some((m) => m.isKingsideCastle() || m.isQueensideCastle());
    const count = new Set(moves.map((m) => m.to)).size;
    return `${name}: ${HOW[piece.type]} ${castle ? 'Şimdi rok da yapabilir: iki kare yana gider, kale yanına atlar.' : takes ? `${count} yere gidebilir, ${count === 1 ? 'orada' : takes === count ? 'hepsinde' : `${takes} yerde`} taş alır.` : `${count} yere gidebilir.`}`;
  }
  if (piece.color === chess.turn()) {
    if (chess.inCheck()) return `${name} şu an oynayamaz: şahın tehdit altında ve bu taş onu kurtaramıyor.`;
    if (piece.type !== 'k' && pinned(chess, square, piece.color)) return `${name} yerinden kalkamaz: kalkarsa şahın açıkta kalır. Buna açmaz denir.`;
  }
  return piece.type === 'k' ? `${name}: Çevresindeki kareler ya dolu ya da tehdit altında.` : `${name}: ${HOW[piece.type]} Şu an önü kapalı.`;
}

function pinned(chess: Chess, square: Square, color: Color) {
  const next = new Chess(chess.fen());
  next.remove(square);
  const king = next.findPiece({ type: 'k', color })[0];
  return Boolean(king) && next.isAttacked(king, other(color));
}

/** Rakibin son hamlesinin sana ne yaptığı */
export function threat(chess: Chess, me: Color): { text: string; squares: Square[] } | null {
  if (chess.turn() !== me) return null;
  if (chess.inCheck()) return { text: 'Şah! Kaç, araya taş koy ya da tehdit eden taşı al.', squares: [] };
  const mine = chess.board().flat().filter((p) => p && p.color === me && p.type !== 'p' && hanging(chess, p.square));
  mine.sort((a, b) => WORTH[b!.type] - WORTH[a!.type]);
  const top = mine[0];
  if (!top) return null;
  const by = chess.get(chess.attackers(top.square, other(me))[0])!.type;
  return { text: `Dikkat: rakibin ${THEIR[by]} ${OBJ[top.type]} almak istiyor.`, squares: mine.map((p) => p!.square) };
}

export function resultText({ winner, reason }: Result, me: Color, foe: string): { title: string; detail: string } {
  const title = !winner ? 'Berabere' : winner === me ? 'Kazandın' : 'Kaybettin';
  const detail = {
    mat: winner === me ? `Şah mat. ${foe} için kaçacak kare kalmadı.` : 'Şah mat. Şahın kaçacak karesi kalmadı.',
    pat: 'Pat: sıradaki oyuncunun şahı tehdit altında değil ama oynayacak hamlesi yok.',
    tekrar: 'Aynı konum üç kez tekrarlandı.',
    elli: '50 hamle boyunca taş alınmadı, piyon oynanmadı.',
    yetersiz: 'Tahtada mat edecek kadar taş kalmadı.',
    terk: winner === me ? `${foe} oyunu bıraktı.` : 'Oyunu bıraktın.',
    anlasma: 'İki oyuncu da beraberliği kabul etti.',
  }[reason];
  return { title, detail };
}
