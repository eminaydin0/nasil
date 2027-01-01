/**
 * Bilgisayar rakibin düşünme motoru. Kuralların sahibi chess.js'tir; burası yalnız hızlı hamle arar.
 * 0x88 tahta, yinelemeli derinleşme, alfa-beta, konum önbelleği (TT), sessizlik araması.
 * Çalıştığı yer bir Web Worker'dır (worker.ts); testlerde doğrudan çağrılır.
 *
 * Taşlar: 1 piyon, 2 at, 3 fil, 4 kale, 5 vezir, 6 şah; siyahlar eksi. Kare: sıra * 16 + sütun.
 * Hamle tek sayıdır: nereden | nereye << 7 | terfi << 14 | bayrak << 17 (1 geçerken alma, 2 rok, 4 çift adım).
 */
const N = [33, 31, 18, 14, -33, -31, -18, -14];
const B = [17, 15, -17, -15];
const R = [16, 1, -16, -1];
const K = [...B, ...R];
const VALUE = [0, 100, 325, 335, 500, 950, 0];
const MATE = 30000;
const INF = 32000;

// Konum tabloları beyazın gözünden, 8. sıradan başlar (bilinen "Simplified Evaluation" değerleri)
const PAWN = [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0];
const PAWN_END = [0, 0, 0, 0, 0, 0, 0, 0, 90, 90, 90, 90, 90, 90, 90, 90, 55, 55, 50, 45, 45, 50, 55, 55, 30, 28, 25, 22, 22, 25, 28, 30, 15, 13, 10, 8, 8, 10, 13, 15, 5, 5, 3, 3, 3, 3, 5, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const KNIGHT = [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50];
const BISHOP = [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20];
const ROOK = [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0];
const QUEEN = [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20];
const KING = [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20];
const KING_END = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];
const MID = [PAWN, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING];
const END = [PAWN, PAWN_END, KNIGHT, BISHOP, ROOK, QUEEN, KING_END];
const PHASE = [0, 0, 1, 1, 2, 4, 0]; // oyun sonuna ne kadar kaldığı; toplam 24

const LETTERS = ' pnbrqk';
const sqName = (s: number) => String.fromCharCode(97 + (s & 7)) + ((s >> 4) + 1);
const sqIndex = (name: string) => (name.charCodeAt(1) - 49) * 16 + name.charCodeAt(0) - 97;
export const moveName = (m: number) => sqName(m & 127) + sqName((m >> 7) & 127) + (((m >> 14) & 7) ? LETTERS[(m >> 14) & 7] : '');

// Konum kimliği: her (taş, kare) için iki sabit sayı
let seed = 20270102;
const rnd = () => {
  seed = (Math.imul(seed ^ (seed >>> 15), 1 | seed) + 0x6d2b79f5) | 0;
  return (seed ^ (seed >>> 7)) | 0;
};
const Z1 = Int32Array.from({ length: 13 * 128 }, rnd);
const Z2 = Int32Array.from({ length: 13 * 128 }, rnd);
const [S1, S2] = [rnd(), rnd()];
const C1 = Int32Array.from({ length: 16 }, rnd);
const C2 = Int32Array.from({ length: 16 }, rnd);

const TT_SIZE = 1 << 19;
const ttKey = new Int32Array(TT_SIZE);
const ttMove = new Int32Array(TT_SIZE);
const ttInfo = new Int32Array(TT_SIZE); // puan + 32768 << 10 | derinlik << 2 | tür

// Bir kare oynadığında kaybolan rok hakları
const CASTLE_MASK = new Uint8Array(128).fill(15);
CASTLE_MASK[0] = 13;
CASTLE_MASK[4] = 12;
CASTLE_MASK[7] = 14;
CASTLE_MASK[112] = 7;
CASTLE_MASK[116] = 3;
CASTLE_MASK[119] = 11;

class Timeout extends Error {}

export class Position {
  b = new Int8Array(128);
  side = 1;
  castle = 0; // 1 beyaz kısa, 2 beyaz uzun, 4 siyah kısa, 8 siyah uzun
  ep = -1;
  half = 0;
  kings = [0, 0]; // beyaz, siyah
  h1 = 0;
  h2 = 0;
  past: number[] = []; // önceki konumların kimliği (tekrar için)
  stack: number[] = [];

  constructor(fen: string) {
    const [board, side, castle, ep, half] = fen.split(' ');
    let s = 112;
    for (const c of board) {
      if (c === '/') s -= 24;
      else if (c >= '1' && c <= '8') s += Number(c);
      else {
        const type = LETTERS.indexOf(c.toLowerCase());
        const color = c === c.toLowerCase() ? -1 : 1;
        this.set(s, type * color);
        if (type === 6) this.kings[color > 0 ? 0 : 1] = s;
        s += 1;
      }
    }
    this.side = side === 'w' ? 1 : -1;
    if (this.side < 0) this.flip();
    for (const [i, c] of [...'KQkq'].entries()) if (castle.includes(c)) this.castle |= 1 << i;
    this.h1 ^= C1[this.castle];
    this.h2 ^= C2[this.castle];
    this.ep = ep && ep !== '-' ? sqIndex(ep) : -1;
    this.half = Number(half) || 0;
  }
  private flip() {
    this.h1 ^= S1;
    this.h2 ^= S2;
  }
  private set(s: number, p: number) {
    const old = this.b[s];
    if (old) {
      this.h1 ^= Z1[(old + 6) * 128 + s];
      this.h2 ^= Z2[(old + 6) * 128 + s];
    }
    if (p) {
      this.h1 ^= Z1[(p + 6) * 128 + s];
      this.h2 ^= Z2[(p + 6) * 128 + s];
    }
    this.b[s] = p;
  }

  attacked(s: number, by: number) {
    const { b } = this;
    for (const d of by > 0 ? [-15, -17] : [15, 17]) if (!((s + d) & 0x88) && b[s + d] === by) return true;
    for (let i = 0; i < 8; i += 1) {
      const n = s + N[i];
      if (!(n & 0x88) && b[n] === 2 * by) return true;
      const k = s + K[i];
      if (!(k & 0x88) && b[k] === 6 * by) return true;
      for (let t = k; !(t & 0x88); t += K[i]) {
        const p = b[t] * by;
        if (!p) continue;
        if (p === 5 || p === (i < 4 ? 3 : 4)) return true;
        break;
      }
    }
    return false;
  }
  inCheck(side = this.side) {
    return this.attacked(this.kings[side > 0 ? 0 : 1], -side);
  }

  /** Kural dışı olabilecekler dahil bütün hamleler; şahı açıkta bırakanı make eler. */
  gen(capturesOnly = false) {
    const { b, side } = this;
    const out: number[] = [];
    for (let s = 0; s < 120; s += 1) {
      if (s & 8) {
        s += 7;
        continue;
      }
      const p = b[s] * side;
      if (p <= 0) continue;
      if (p === 1) {
        const fwd = side * 16;
        const last = side > 0 ? 7 : 0;
        const push = (t: number, flag = 0) => {
          if (t >> 4 === last) for (let q = 5; q > 1; q -= 1) out.push(s | (t << 7) | (q << 14));
          else out.push(s | (t << 7) | (flag << 17));
        };
        for (const t of [s + fwd - 1, s + fwd + 1]) {
          if (t & 0x88) continue;
          if (b[t] * side < 0) push(t);
          else if (t === this.ep) push(t, 1);
        }
        const one = s + fwd;
        if (!(one & 0x88) && !b[one] && (!capturesOnly || one >> 4 === last)) {
          push(one);
          if (!capturesOnly && s >> 4 === (side > 0 ? 1 : 6) && !b[one + fwd]) push(one + fwd, 4);
        }
        continue;
      }
      const dirs = p === 2 ? N : p === 3 ? B : p === 4 ? R : K;
      for (const d of dirs) {
        for (let t = s + d; !(t & 0x88); t += d) {
          const hit = b[t] * side;
          if (hit > 0) break;
          if (hit < 0 || !capturesOnly) out.push(s | (t << 7));
          if (hit < 0 || p === 2 || p === 6) break;
        }
      }
      if (p === 6 && !capturesOnly) {
        const rights = side > 0 ? this.castle & 3 : this.castle >> 2;
        if (rights && !this.attacked(s, -side)) {
          if (rights & 1 && !b[s + 1] && !b[s + 2] && !this.attacked(s + 1, -side)) out.push(s | ((s + 2) << 7) | (2 << 17));
          if (rights & 2 && !b[s - 1] && !b[s - 2] && !b[s - 3] && !this.attacked(s - 1, -side)) out.push(s | ((s - 2) << 7) | (2 << 17));
        }
      }
    }
    return out;
  }

  /** Hamleyi oynar; kendi şahını açıkta bırakıyorsa geri alıp false döner. */
  make(m: number) {
    const from = m & 127;
    const to = (m >> 7) & 127;
    const promo = (m >> 14) & 7;
    const flag = m >> 17;
    const { side } = this;
    const piece = this.b[from];
    const taken = this.b[to];
    this.stack.push(m, taken, this.castle, this.ep, this.half, this.h1, this.h2);
    this.past.push(this.h1);
    this.set(from, 0);
    this.set(to, promo ? promo * side : piece);
    if (flag === 1) this.set(to - side * 16, 0);
    if (flag === 2) {
      const short = to > from;
      this.set(short ? to + 1 : to - 2, 0);
      this.set(short ? to - 1 : to + 1, 4 * side);
    }
    if (piece * side === 6) this.kings[side > 0 ? 0 : 1] = to;
    this.h1 ^= C1[this.castle];
    this.h2 ^= C2[this.castle];
    this.castle &= CASTLE_MASK[from] & CASTLE_MASK[to];
    this.h1 ^= C1[this.castle];
    this.h2 ^= C2[this.castle];
    this.ep = flag === 4 ? to - side * 16 : -1;
    this.half = taken || piece * side === 1 ? 0 : this.half + 1;
    this.side = -side;
    this.flip();
    if (this.inCheck(side)) {
      this.undo();
      return false;
    }
    return true;
  }
  undo() {
    const [m, taken, castle, ep, half, h1, h2] = this.stack.splice(-7);
    const from = m & 127;
    const to = (m >> 7) & 127;
    const flag = m >> 17;
    this.past.pop();
    this.side = -this.side;
    const { b, side } = this;
    b[from] = (m >> 14) & 7 ? side : b[to];
    b[to] = taken;
    if (flag === 1) b[to - side * 16] = -side;
    if (flag === 2) {
      const short = to > from;
      b[short ? to - 1 : to + 1] = 0;
      b[short ? to + 1 : to - 2] = 4 * side;
    }
    if (b[from] * side === 6) this.kings[side > 0 ? 0 : 1] = from;
    this.castle = castle;
    this.ep = ep;
    this.half = half;
    this.h1 = h1;
    this.h2 = h2;
  }
  makeNull() {
    this.stack.push(0, 0, this.castle, this.ep, this.half, this.h1, this.h2);
    this.past.push(this.h1);
    this.ep = -1;
    this.side = -this.side;
    this.flip();
  }
  undoNull() {
    const state = this.stack.splice(-7);
    this.past.pop();
    this.side = -this.side;
    [, , this.castle, this.ep, this.half, this.h1, this.h2] = state;
  }
  repeated() {
    const { past, h1, half } = this;
    for (let i = past.length - 2, n = 0; i >= 0 && n <= half; i -= 2, n += 2) if (past[i] === h1) return true;
    return false;
  }

  /** Konumun puanı, sırası gelenin gözünden (100 = bir piyon). */
  evaluate() {
    const { b } = this;
    let mid = 0;
    let end = 0;
    let phase = 0;
    let material = 0;
    const bishops = [0, 0];
    const files = [new Int8Array(10), new Int8Array(10)]; // piyon sayısı, sütun + 1
    for (let s = 0; s < 120; s += 1) if (!(s & 8) && (b[s] === 1 || b[s] === -1)) files[b[s] > 0 ? 0 : 1][(s & 7) + 1] += 1;
    for (let s = 0; s < 120; s += 1) {
      if (s & 8) {
        s += 7;
        continue;
      }
      const p = b[s];
      if (!p) continue;
      const white = p > 0;
      const type = white ? p : -p;
      const sign = white ? 1 : -1;
      const file = s & 7;
      const rank = s >> 4;
      const at = (white ? 7 - rank : rank) * 8 + file;
      let m = VALUE[type] + MID[type][at];
      let e = VALUE[type] + END[type][at];
      material += sign * VALUE[type];
      phase += PHASE[type];
      const own = files[white ? 0 : 1];
      const foe = files[white ? 1 : 0];
      if (type === 1) {
        if (own[file + 1] > 1) {
          m -= 8;
          e -= 14;
        }
        if (!own[file] && !own[file + 2]) {
          m -= 10;
          e -= 12;
        }
        // Geçer piyon: önünde onu durduracak rakip piyon yok
        let passed = true;
        for (let t = s + sign * 16; passed && !(t & 0x88); t += sign * 16) for (let d = -1; d < 2; d += 1) if (!((t + d) & 0x88) && b[t + d] === -sign) passed = false;
        if (passed) {
          const far = white ? rank : 7 - rank;
          m += far * far * 2;
          e += far * far * 4;
        }
      } else if (type === 3) bishops[white ? 0 : 1] += 1;
      else if (type === 4 && !own[file + 1]) m += foe[file + 1] ? 10 : 20;
      else if (type === 6) for (let f = file; f < file + 3; f += 1) if (f > 0 && f < 9 && !own[f]) m -= 14; // şahın önü açık
      if (type > 2 && type < 6) {
        let free = 0;
        for (const d of type === 3 ? B : type === 4 ? R : K) for (let t = s + d; !(t & 0x88) && !b[t]; t += d) free += 1;
        const w = type === 5 ? 1 : 3;
        m += free * w;
        e += free * w;
      }
      mid += sign * m;
      end += sign * e;
    }
    for (const i of [0, 1])
      if (bishops[i] > 1) {
        mid += i ? -30 : 30;
        end += i ? -45 : 45;
      }
    const weight = Math.min(24, phase);
    let score = (mid * weight + end * (24 - weight)) / 24;
    // Kazanılmış oyun sonu: yalnız kalan şahı kenara it, kendi şahını yaklaştır
    if (weight < 10 && Math.abs(material) > 300) {
      const winner = material > 0 ? 0 : 1;
      const [a, z] = [this.kings[winner], this.kings[1 - winner]];
      const edge = Math.abs((z & 7) - 3.5) + Math.abs((z >> 4) - 3.5);
      const near = 14 - Math.abs((a & 7) - (z & 7)) - Math.abs((a >> 4) - (z >> 4));
      score += (winner ? -1 : 1) * (edge * 12 + near * 5);
    }
    return Math.round(score) * this.side + 8;
  }
}

class Searcher {
  nodes = 0;
  stop: number;
  history = new Int32Array(7 * 128);
  killers: number[][] = Array.from({ length: 96 }, () => [0, 0]);
  p: Position;
  constructor(p: Position, stop: number) {
    this.p = p;
    this.stop = stop;
  }

  order(moves: number[], first: number, ply: number) {
    const { b } = this.p;
    const score = (m: number) => {
      if (m === first) return 1e9;
      const taken = Math.abs(b[(m >> 7) & 127]);
      const piece = Math.abs(b[m & 127]);
      if (taken || (m >> 14) & 7) return 1e8 + VALUE[taken] * 16 - VALUE[piece] + VALUE[(m >> 14) & 7];
      if (m === this.killers[ply][0]) return 9e7;
      if (m === this.killers[ply][1]) return 8e7;
      return this.history[piece * 128 + ((m >> 7) & 127)];
    };
    return moves.map((m) => [score(m), m]).sort((x, y) => y[0] - x[0]).map((x) => x[1]);
  }

  tick() {
    this.nodes += 1;
    if (!(this.nodes & 1023) && Date.now() > this.stop) throw new Timeout();
  }

  /** Yalnız taş almalar: değişim bitmeden puan verilmez. */
  quiet(alpha: number, beta: number, ply: number): number {
    this.tick();
    const { p } = this;
    const stand = p.evaluate();
    if (stand >= beta || ply > 90) return stand;
    let best = stand;
    let a = Math.max(alpha, stand);
    for (const m of this.order(p.gen(true), 0, ply)) {
      if (stand + VALUE[Math.abs(p.b[(m >> 7) & 127])] + 200 < a && !((m >> 14) & 7)) continue;
      if (!p.make(m)) continue;
      const score = -this.quiet(-beta, -a, ply + 1);
      p.undo();
      if (score > best) best = score;
      if (score > a) a = score;
      if (a >= beta) break;
    }
    return best;
  }

  search(depth: number, alpha: number, beta: number, ply: number, canNull = true): number {
    const { p } = this;
    if (ply && (p.half >= 100 || p.repeated())) return 0;
    const check = p.inCheck();
    const d = check ? depth + 1 : depth;
    if (d <= 0 || ply > 80) return this.quiet(alpha, beta, ply);
    this.tick();

    const slot = p.h1 & (TT_SIZE - 1);
    let first = 0;
    if (ttKey[slot] === p.h2) {
      first = ttMove[slot];
      const info = ttInfo[slot];
      if (ply && ((info >> 2) & 255) >= d) {
        let score = (info >>> 10) - 32768;
        if (score > MATE - 200) score -= ply;
        else if (score < -MATE + 200) score += ply;
        const kind = info & 3;
        if (kind === 0 || (kind === 1 && score >= beta) || (kind === 2 && score <= alpha)) return score;
      }
    }
    // Boş hamle: sıramı versem bile iyiysem bu dalı uzatma (yalnız piyonlu oyun sonunda kullanılmaz)
    if (canNull && !check && d >= 3 && ply && beta < MATE - 200 && p.b.some((x) => x * p.side > 1 && x * p.side < 6) && p.evaluate() >= beta) {
      p.makeNull();
      const score = -this.search(d - 3, -beta, -beta + 1, ply + 1, false);
      p.undoNull();
      if (score >= beta) return beta;
    }

    let best = -INF;
    let bestMove = 0;
    let a = alpha;
    let played = 0;
    for (const m of this.order(p.gen(), first, ply)) {
      const calm = !p.b[(m >> 7) & 127] && !((m >> 14) & 7);
      if (!p.make(m)) continue;
      played += 1;
      let score: number;
      if (played === 1) score = -this.search(d - 1, -beta, -a, ply + 1);
      else {
        const less = calm && played > 4 && d >= 3 && !check ? 1 + Number(played > 14) : 0;
        score = -this.search(d - 1 - less, -a - 1, -a, ply + 1);
        if (score > a && (less || score < beta)) score = -this.search(d - 1, -beta, -a, ply + 1);
      }
      p.undo();
      if (score > best) {
        best = score;
        bestMove = m;
      }
      if (score > a) a = score;
      if (a >= beta) {
        if (calm) {
          const k = this.killers[ply];
          if (k[0] !== m) [k[1], k[0]] = [k[0], m];
          this.history[Math.abs(p.b[m & 127]) * 128 + ((m >> 7) & 127)] += d * d;
        }
        break;
      }
    }
    if (!played) return check ? -MATE + ply : 0;
    let stored = best;
    if (stored > MATE - 200) stored += ply;
    else if (stored < -MATE + 200) stored -= ply;
    ttKey[slot] = p.h2;
    ttMove[slot] = bestMove;
    ttInfo[slot] = ((stored + 32768) << 10) | (Math.min(255, d) << 2) | (best >= beta ? 1 : best <= alpha ? 2 : 0);
    return best;
  }
}

export type Found = { move: string; score: number; depth: number };

/** Oyunun başından beri oynanan hamlelerle kurulur; böylece konum tekrarını görür. */
export function positionFrom(moves: string[], fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1') {
  const p = new Position(fen);
  for (const name of moves) {
    const m = p.gen().find((x) => moveName(x) === name);
    if (m === undefined || !p.make(m)) throw new Error(`Geçersiz hamle: ${name}`);
  }
  return p;
}

/** Süre dolana ya da derinliğe ulaşana kadar en iyi hamleyi arar. */
export function think(p: Position, { ms = 1000, depth = 64 } = {}): Found | null {
  const legal = p.gen().filter((m) => {
    if (!p.make(m)) return false;
    p.undo();
    return true;
  });
  if (!legal.length) return null;
  const s = new Searcher(p, Date.now() + ms);
  let found: Found = { move: moveName(legal[0]), score: 0, depth: 0 };
  const marks = [p.stack.length, p.past.length];
  try {
    for (let d = 1; d <= depth; d += 1) {
      const score = s.search(d, -INF, INF, 0);
      const slot = p.h1 & (TT_SIZE - 1);
      if (ttKey[slot] === p.h2 && legal.includes(ttMove[slot])) found = { move: moveName(ttMove[slot]), score, depth: d };
      if (Math.abs(score) > MATE - 200 && d > 2) break;
      if (legal.length === 1 && d > 3) break;
    }
  } catch (error) {
    if (!(error instanceof Timeout)) throw error;
    while (p.stack.length > marks[0]) {
      // Yarım kalan dalı geri sar: boş hamle 0 olarak yazılmıştır
      if (p.stack[p.stack.length - 7] === 0) p.undoNull();
      else p.undo();
    }
  }
  return found;
}

/** Her hamlenin ayrı puanı: kolay seviyeler bunların arasından bilerek şaşırır. */
export function scoreMoves(p: Position, depth: number): Found[] {
  const s = new Searcher(p, Infinity);
  const out: Found[] = [];
  for (const m of p.gen()) {
    if (!p.make(m)) continue;
    out.push({ move: moveName(m), score: p.repeated() ? 0 : -s.search(depth - 1, -INF, INF, 1), depth });
    p.undo();
  }
  return out.sort((a, b) => b.score - a.score);
}

export function perft(p: Position, depth: number): number {
  if (!depth) return 1;
  let n = 0;
  for (const m of p.gen()) {
    if (!p.make(m)) continue;
    n += perft(p, depth - 1);
    p.undo();
  }
  return n;
}
