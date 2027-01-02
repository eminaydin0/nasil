import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Uygulama dosyaları uzantısız içe aktarır; Node'da .ts eklenir
registerHooks({
  resolve(specifier, context, next) {
    if (/^\.\.?\//.test(specifier) && !/\.\w+$/.test(specifier) && /satranc/.test(context.parentURL || '')) return next(`${specifier}.ts`, context);
    return next(specifier, context);
  },
});
const { Chess } = await import('chess.js');
const { Position, perft, think } = await import('../src/lib/satranc/search.ts');
const { chooseMove } = await import('../src/lib/satranc/bot.ts');
const { bookMove, openingName } = await import('../src/lib/satranc/openings.ts');
const { isBotTurn, replay, restoreTable, tableReducer } = await import('../src/lib/satranc/table.ts');
const { describe, isRisky, resultText, threat } = await import('../src/lib/satranc/teach.ts');

const { MODES, START_FEN, boardFen, shuffledRank, startFen } = await import('../src/lib/satranc/modes.ts');

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const play = (table, list) => list.split(' ').reduce((t, uci) => tableReducer(t, { type: 'move', match: t.match, ply: t.moves.length, color: replay(t.moves, t.fen).turn(), uci }), table);
const begin = (patch = {}) => tableReducer({ ...restoreTable(null, 'ev-1'), ...patch }, { type: 'start', match: 7 });

test('motor, bilinen konumlarda doğru sayıda hamle üretir', () => {
  const known = [
    [START, 4, 197281],
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 5, 674624],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 4, 422333],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
  ];
  for (const [fen, depth, count] of known) {
    const p = new Position(fen);
    const key = [p.h1, p.h2];
    assert.equal(perft(p, depth), count);
    assert.deepEqual([p.h1, p.h2], key, 'geri alınan hamle konum kimliğini bozmaz');
  }
});

test('motor matı bulur ve süresi dolunca konumu bozmadan bırakır', () => {
  assert.equal(think(new Position('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1'), { ms: 300 }).move, 'a1a8');
  assert.equal(think(new Position('2rr3k/pp3pp1/1nnqbN1p/3pN3/2pP4/2P3Q1/PPB4P/R4RK1 w - - 0 1'), { ms: 1500 }).move, 'g3g6');
  const p = new Position(START);
  const before = [p.b.join(), p.h1, p.h2, p.side, p.castle];
  think(p, { ms: 60 });
  assert.deepEqual([p.b.join(), p.h1, p.h2, p.side, p.castle], before);
});

test('her seviye baştan sona yalnız geçerli hamle oynar', () => {
  for (const [w, b] of [['acemi', 'orta'], ['orta', 'acemi'], ['usta', 'acemi']]) {
    const moves = [];
    const chess = new Chess();
    while (!chess.isGameOver() && moves.length < 70) {
      const uci = chooseMove(moves, chess.turn() === 'w' ? w : b, { ms: 25 });
      chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      moves.push(uci);
    }
    assert.ok(moves.length > 4);
  }
});

test('usta bedava veziri alır', () => {
  assert.equal(chooseMove('a2a3 e7e5 h2h3 d8g5 d2d4 g5g2'.split(' '), 'usta', { ms: 250 }), 'f1g2');
});

test('açılış kitabındaki her hamle kurala uygundur', () => {
  for (let i = 0; i < 60; i += 1) {
    const moves = [];
    const chess = new Chess();
    for (let uci = bookMove(moves); uci; uci = bookMove(moves)) {
      chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      moves.push(uci);
    }
  }
  assert.equal(openingName('e2e4 c7c5 g1f3'.split(' ')), 'Sicilya Savunması');
});

test('masa: sıra, numara ve kural dışı istekler yok sayılır', () => {
  const t = begin();
  assert.equal(tableReducer(t, { type: 'move', match: 7, ply: 0, color: 'b', uci: 'e7e5' }), t);
  assert.equal(tableReducer(t, { type: 'move', match: 6, ply: 0, color: 'w', uci: 'e2e4' }), t);
  assert.equal(tableReducer(t, { type: 'move', match: 7, ply: 1, color: 'w', uci: 'e2e4' }), t);
  assert.equal(tableReducer(t, { type: 'move', match: 7, ply: 0, color: 'w', uci: 'e2e5' }), t);
  assert.equal(tableReducer(t, { type: 'move', match: 7, ply: 0, color: null, uci: 'e2e4' }), t);
  assert.deepEqual(play(t, 'e2e4').moves, ['e2e4']);
});

test('masa: mat, üç tekrar, geri alma', () => {
  const mate = play(begin(), 'f2f3 e7e5 g2g4 d8h4');
  assert.equal(mate.phase, 'over');
  assert.deepEqual(mate.result, { winner: 'b', reason: 'mat' });
  const back = tableReducer(mate, { type: 'undo' });
  assert.equal(back.phase, 'playing');
  assert.deepEqual(back.moves, ['f2f3', 'e7e5']);
  const draw = play(begin(), 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8');
  assert.deepEqual(draw.result, { winner: null, reason: 'tekrar' });
});

test('masa: misafir, beraberlik, bırakma, rövanş', () => {
  let t = tableReducer(restoreTable(null, 'ev-1'), { type: 'seat', id: 'm', name: ' Ayşe ' });
  assert.equal(t.guest.name, 'Ayşe');
  assert.equal(tableReducer(t, { type: 'seat', id: 'x', name: 'Can' }), t, 'üçüncü kişi oturamaz');
  t = tableReducer(t, { type: 'start', match: 7 });
  assert.equal(isBotTurn(play(t, 'e2e4')), false);
  assert.equal(isBotTurn(tableReducer(play(t, 'e2e4'), { type: 'away' })), true);
  const offer = tableReducer(t, { type: 'draw', match: 7, ply: 0, color: 'b' });
  assert.equal(offer.draw, 'b');
  assert.equal(tableReducer(offer, { type: 'draw', match: 7, ply: 0, color: 'b' }).phase, 'playing', 'kendi teklifini kabul edemez');
  assert.equal(tableReducer(offer, { type: 'draw', match: 7, ply: 0, color: 'w' }).result.reason, 'anlasma');
  assert.equal(play(offer, 'e2e4').draw, null, 'hamle teklifi düşürür');
  assert.deepEqual(tableReducer(t, { type: 'resign', match: 7, color: 'w' }).result, { winner: 'b', reason: 'terk' });
  assert.equal(tableReducer(t, { type: 'start', match: 8, swap: true }).hostColor, 'b');
  const mid = tableReducer(begin(), { type: 'seat', id: 'm', name: 'Ayşe' });
  assert.equal(mid.away, true, 'süren oyunun ortasına oturulmaz');
});

test('bozuk kayıt yeni masaya döner', () => {
  assert.equal(restoreTable({ host: { id: 'ev-1' }, moves: ['e2e5'], phase: 'playing' }, 'ev-1').phase, 'menu');
  assert.equal(restoreTable({ host: { id: 'baska' }, moves: [] }, 'ev-1').host.id, 'ev-1');
  const t = play(begin(), 'e2e4 e7e5');
  assert.deepEqual(restoreTable(JSON.parse(JSON.stringify(t)), 'ev-1'), t);
});

test('öğretmen: açmaz, tehdit, tehlikeli kare, sonuç', () => {
  assert.match(describe(new Chess('4r1k1/8/8/8/8/8/4N3/4K3 w - - 0 1'), 'e2'), /açmaz/);
  assert.match(describe(new Chess(), 'g1'), /^At: L çizer.*2 yere/);
  assert.match(describe(new Chess('r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1'), 'b7'), /2 yere gidebilir, 1 yerde taş alır/);
  assert.match(threat(new Chess('4k3/8/8/3p4/4N3/8/8/4K3 w - - 0 1'), 'w').text, /piyonu atını/);
  assert.equal(threat(new Chess(), 'w'), null);
  const chess = new Chess('4k3/8/3p4/8/8/8/4Q3/4K3 w - - 0 1');
  const risky = (to) => isRisky(chess.fen(), chess.moves({ square: 'e2', verbose: true }).find((m) => m.to === to));
  assert.equal(risky('e5'), true);
  assert.equal(risky('e4'), false);
  assert.equal(resultText({ winner: 'w', reason: 'mat' }, 'w', 'Bilgisayar').title, 'Kazandın');
});

test('modlar: her diziliş geçerlidir, motor ve kural kitaplığı aynı hamleleri görür', () => {
  const fens = MODES.flatMap((m) => ['yok', 'kale', 'vezir'].flatMap((odds) => ['w', 'b'].map((weak) => startFen(m.id, { seed: 12345, odds, weak }))));
  for (const fen of new Set(fens)) {
    const chess = new Chess(fen);
    assert.equal(chess.isGameOver(), false);
    assert.equal(perft(new Position(fen), 3), chess.perft(3), fen);
  }
  assert.equal(startFen('klasik'), START_FEN);
});

test('karışık: taşlar tam, filler ayrı renkte, diziliş oyundan oyuna değişir', () => {
  const ranks = Array.from({ length: 200 }, (_, i) => shuffledRank(1767300000000 + i * 977));
  for (const rank of ranks) {
    assert.equal([...rank].sort().join(''), 'BBKNNQRR');
    assert.equal((rank.indexOf('B') + rank.lastIndexOf('B')) % 2, 1);
  }
  assert.ok(new Set(ranks).size > 100);
});

test('avans: eksik taş hep bilgisayarındır, misafir varken kapalıdır', () => {
  const at = (patch) => begin(patch).fen;
  assert.match(at({ odds: 'vezir', side: 'w' }), /^rnb1kbnr.*RNBQKBNR w KQkq/);
  assert.match(at({ odds: 'vezir', side: 'b' }), /^rnbqkbnr.*RNB1KBNR w KQkq/);
  assert.match(at({ odds: 'kale', side: 'w' }), /^1nbqkbnr.*RNBQKBNR w KQk /);
  assert.equal(at({ odds: 'vezir', guest: { id: 'm', name: 'Ayşe' } }), START_FEN);
  assert.equal(at({ odds: 'vezir', mode: 'vezir' }), startFen('vezir'));
  const again = tableReducer(begin({ odds: 'vezir', side: 'w' }), { type: 'start', match: 8, swap: true });
  assert.match(again.fen, /^rnbqkbnr.*RNB1KBNR/, 'rövanşta da bilgisayar eksik');
});

test('modlar: bilgisayar her dizilişte geçerli oynar, kayıt geri yüklenir', () => {
  for (const { id } of MODES)
    for (const level of ['acemi', 'usta']) {
      let t = begin({ mode: id });
      while (t.phase === 'playing' && t.moves.length < 24) {
        const uci = chooseMove(t.moves, level, { ms: 20, fen: t.fen });
        const next = tableReducer(t, { type: 'move', match: 7, ply: t.moves.length, color: replay(t.moves, t.fen).turn(), uci });
        assert.notEqual(next, t, `${id}: ${uci}`);
        t = next;
      }
      assert.deepEqual(restoreTable(JSON.parse(JSON.stringify(t)), 'ev-1'), t);
    }
});

test('modlardan önceki kayıt klasik oyun olarak açılır, bozuk diziliş yeni masaya döner', () => {
  const t = play(begin(), 'e2e4');
  const { fen, mode, odds, ...old } = JSON.parse(JSON.stringify(t));
  assert.deepEqual(restoreTable(old, 'ev-1'), { ...old, fen, mode, odds });
  assert.equal(restoreTable({ ...t, fen: 'bozuk' }, 'ev-1').phase, 'menu');
  assert.equal(boardFen({ ...t, phase: 'menu', mode: 'at' }), startFen('at'));
});
