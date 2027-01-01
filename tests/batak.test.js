import test from 'node:test';
import assert from 'node:assert/strict';
import { allCards, applyMove, callOptions, createDeck, legalCards, nextDeal, scoreRound, startMatch, trickOf, winning } from '../src/lib/batak/engine.ts';
import { chooseMove } from '../src/lib/batak/bot.ts';
import { restoreTable, tableFor, tableReducer, validGame, viewFor } from '../src/lib/batak/table.ts';
import { MODES, handSize, sizeOf } from '../src/lib/batak/config.ts';
import { moveText, teamName, teamShort } from '../src/lib/batak/text.ts';
import { PLAY_SEO, RULES } from '../src/lib/batak/guide.js';
import { shuffle } from '../src/lib/shuffle.js';

/** Tekrarlanabilir rastgelelik (mulberry32) */
function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const c = (id) => createDeck().find((card) => card.id === id);
const cs = (text) => text.split(' ').filter(Boolean).map(c);
const trick = (text) => cs(text).map((card, seat) => ({ seat, card }));
const ids = (cards) => cards.map((card) => card.id).sort().join(' ');
const people = (n) => ['Ayşe', 'Mehmet', 'Hüseyin', 'Rıza'].slice(0, n).map((name) => ({ name, isBot: true }));
const newGame = (mode = 'ihaleli', seed = 1, rounds = 3) => startMatch({ players: people(sizeOf(mode)), mode, rounds, dealer: 0, deck: shuffle(createDeck(), seeded(seed)) });
const say = (game, ...values) => values.reduce((g, value) => applyMove(g, { type: 'call', value }).game, game);

test('dağıtım: dört kişide 13, gömmelide 16 kart ve yerde 4', () => {
  for (const { id } of MODES) {
    const g = newGame(id);
    assert.ok(g.players.every((p) => p.hand.length === handSize(id)));
    assert.equal(g.kitty.length, id === 'gommeli' ? 4 : 0);
    assert.equal(new Set(allCards(g).map((card) => card.id)).size, 52);
    assert.equal(g.turn, 1);
  }
});

test('renge uyulur, yerdeki geçilebiliyorsa geçilir', () => {
  const legal = (hand, table, broken = true) => ids(legalCards(cs(hand), trick(table), 'S', broken));
  assert.equal(legal('H3 H12 D1 S2', 'H10'), 'H12');
  assert.equal(legal('H3 H1 S2', 'H13'), 'H1'); // As, Kralı geçer
  assert.equal(legal('H3 H4 S2', 'H10'), 'H3 H4');
  assert.equal(legal('D3 S2 S9', 'H10'), 'S2 S9'); // renk yok: koz zorunlu
  assert.equal(legal('D3 S2 S9', 'H10 S5'), 'S9'); // daha büyük koz varsa o
  assert.equal(legal('D3 S2 S4', 'H10 S5'), 'S2 S4'); // yoksa küçük koz yine zorunlu
  assert.equal(legal('H3 H12 S9', 'H10 S5'), 'H12 H3'); // el kesildi: büyütmek gerekmez
  assert.equal(legal('D3 C4', 'H10'), 'C4 D3');
});

test('koz düşmeden kozla çıkılmaz; elde yalnız koz varsa çıkılır', () => {
  assert.equal(ids(legalCards(cs('S1 H2'), [], 'S', false)), 'H2');
  assert.equal(ids(legalCards(cs('S1 H2'), [], 'S', true)), 'H2 S1');
  assert.equal(ids(legalCards(cs('S1 S2'), [], 'S', false)), 'S1 S2');
});

test('eli en büyük koz, koz yoksa açılan rengin en büyüğü alır', () => {
  assert.equal(winning(trick('H10 H1 D1 H13'), 'S').card.id, 'H1');
  assert.equal(winning(trick('H1 S2 S3 H13'), 'S').card.id, 'S3');
});

test('ihale: 4’ten başlar, artarak döner, pas diyen bir daha konuşmaz', () => {
  let g = newGame();
  assert.deepEqual(callOptions(g), [4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  for (const value of [3, 14, 4.5, '4', null, undefined]) assert.equal(applyMove(g, { type: 'call', value }), null);
  g = say(g, 4, 0, 5, 0); // 1: 4, 2: pas, 3: 5, 0: pas
  assert.equal(g.turn, 1);
  assert.equal(applyMove(g, { type: 'call', value: 5 }), null);
  const done = applyMove(g, { type: 'call', value: 0 });
  assert.deepEqual([done.game.phase, done.game.declarer, done.game.bid, done.game.turn, done.last.won], ['trump', 3, 5, 3, 3]);
});

test('son konuşan pas dışında tek sözü söylerse ihale onda kalır; 13 diyen hemen alır', () => {
  const a = say(newGame(), 0, 0, 0, 4);
  assert.deepEqual([a.phase, a.declarer], ['trump', 0]);
  const b = say(newGame(), 13);
  assert.deepEqual([b.phase, b.declarer, b.bid], ['trump', 1, 13]);
});

test('herkes pas derse aynı tur yeniden dağıtılır, dağıtan değişir', () => {
  const g = say(newGame(), 0, 0, 0, 0);
  assert.equal(g.phase, 'passed');
  const next = nextDeal(g, shuffle(createDeck(), seeded(9)));
  assert.deepEqual([next.phase, next.round, next.deal, next.dealer, next.turn], ['bid', 1, 2, 1, 2]);
});

test('koz maça: pas yok, herkes bir kez söyler, koz maçadır', () => {
  let g = newGame('koz');
  assert.equal(applyMove(g, { type: 'call', value: 0 }), null);
  g = say(g, 3, 1, 1, 2);
  assert.deepEqual([g.phase, g.trump, g.turn, g.calls], ['playing', 'S', 1, [2, 3, 1, 1]]);
});

test('gömmeli: yerdeki kartlar ihaleyi alana gider, tam 4 kart gömülür', () => {
  let g = say(newGame('gommeli'), 4, 0, 0);
  assert.equal(g.players[1].hand.length, 20);
  assert.equal(g.taken.length, 4);
  g = applyMove(g, { type: 'trump', suit: 'H' }).game;
  assert.equal(g.phase, 'bury');
  const hand = g.players[1].hand.map((card) => card.id);
  for (const cards of [hand.slice(0, 3), hand.slice(0, 5), [hand[0], hand[0], hand[1], hand[2]], [g.players[0].hand[0].id, ...hand.slice(0, 3)], null]) assert.equal(applyMove(g, { type: 'bury', cards }), null);
  g = applyMove(g, { type: 'bury', cards: hand.slice(0, 4) }).game;
  assert.deepEqual([g.phase, g.turn, g.players[1].hand.length, g.buried.length], ['playing', 1, 16, 4]);
  assert.equal(new Set(allCards(g).map((card) => card.id)).size, 52);
});

test('puan: tutan aldığı el kadar, batan ihale kadar eksi, hiç alamayan ihale kadar eksi', () => {
  const points = (over, teams = 4) => scoreRound({ mode: 'ihaleli', bid: 6, declarer: 0, calls: [], ...over }, teams).map((s) => s.points);
  assert.deepEqual(points({ tricks: [8, 3, 2, 0] }), [8, 3, 2, -6]);
  assert.deepEqual(points({ tricks: [5, 3, 4, 1] }), [-6, 3, 4, 1]);
  assert.deepEqual(points({ mode: 'esli', bid: 8, declarer: 2, tricks: [3, 2, 5, 3] }, 2), [8, 5]);
  assert.deepEqual(points({ mode: 'esli', bid: 9, declarer: 2, tricks: [3, 2, 5, 3] }, 2), [-9, 5]);
  assert.deepEqual(points({ mode: 'koz', bid: 0, declarer: -1, calls: [3, 2, 4, 1], tricks: [5, 2, 3, 3] }), [3, 2, -4, 1]);
});

test('botlar her türde maçı kurallara uyarak bitirir; kart ve el sayıları hep tutar', () => {
  const random = seeded(5);
  for (const { id: mode } of MODES) {
    for (const level of ['acemi', 'usta']) {
      let t = { ...restoreTable(null, 'ev'), mode, level, rounds: 3 };
      t = tableReducer(t, { type: 'start', match: 1, deck: shuffle(createDeck(), random), dealer: 0 });
      for (let guard = 0; t.game.phase !== 'matchEnd'; guard += 1) {
        assert.ok(guard < 900, `${mode} bitmedi`);
        if (['roundEnd', 'passed'].includes(t.game.phase)) {
          t = tableReducer(t, { type: 'deal', deck: shuffle(createDeck(), random) });
          continue;
        }
        const { turn } = t.game;
        const next = tableReducer(t, { type: 'move', match: 1, seq: t.seq, seat: turn, move: chooseMove(viewFor(t, turn), level, random) });
        assert.notEqual(next, t, `${mode}/${level}: geçersiz hamle (${t.game.phase})`);
        t = next;
        assert.ok(validGame(t.game));
      }
      assert.equal(t.history.length, 3);
      assert.ok(t.history.every((round) => round.reduce((sum, s) => sum + s.took, 0) === handSize(mode)));
      assert.deepEqual(t.game.totals, t.game.totals.map((_, i) => t.history.reduce((sum, round) => sum + round[i].points, 0)));
    }
  }
});

test('görünüm: başkasının eli, yerdeki, alınan ve gömülen kartlar gitmez', () => {
  let t = { ...restoreTable(null, 'ev'), mode: 'gommeli' };
  t = tableReducer(t, { type: 'start', match: 1, deck: shuffle(createDeck(), seeded(3)), dealer: 0 });
  const secret = (seat) => {
    const sent = JSON.stringify(viewFor(t, seat));
    const hidden = [...t.game.kitty, ...t.game.players.flatMap((p, i) => (i === seat ? [] : p.hand)), ...(t.game.declarer === seat ? [] : t.game.buried)];
    assert.ok(hidden.every((card) => !sent.includes(`"${card.id}"`)), `koltuk ${seat}`);
  };
  const move = (m) => (t = tableReducer(t, { type: 'move', match: 1, seq: t.seq, seat: t.game.turn, move: m }));
  [0, 1, 2].forEach(secret);
  move({ type: 'call', value: 4 });
  move({ type: 'call', value: 0 });
  move({ type: 'call', value: 0 });
  [0, 1, 2].forEach(secret);
  assert.equal(viewFor(t, 1).taken.length, 4);
  move({ type: 'trump', suit: 'S' });
  move({ type: 'bury', cards: t.game.players[1].hand.slice(-4).map((card) => card.id) });
  [0, 1, 2].forEach(secret);
  assert.equal(viewFor(t, 1).buried.length, 4);
});

test('masa: dördüncü kişi gelince gömmeli ihaleliye döner, sıra dışı hamle yok sayılır', () => {
  let t = tableReducer(restoreTable(null, 'ev'), { type: 'mode', mode: 'gommeli' });
  for (const id of ['a', 'b']) t = tableReducer(t, { type: 'seat', id, name: id });
  assert.equal(t.mode, 'gommeli');
  t = tableReducer(t, { type: 'seat', id: 'd', name: 'd' });
  assert.equal(t.mode, 'ihaleli');
  assert.equal(tableReducer(t, { type: 'mode', mode: 'gommeli' }).mode, 'ihaleli');
  t = tableReducer(t, { type: 'start', match: 7, deck: createDeck(), dealer: 0 });
  assert.equal(tableReducer(t, { type: 'move', match: 7, seq: 0, seat: 0, move: { type: 'call', value: 4 } }), t);
  assert.equal(tableReducer(t, { type: 'move', match: 7, seq: 0, seat: 1, move: undefined }), t);
  assert.equal(tableFor(t, 'yok').view, null);
  assert.deepEqual(restoreTable(JSON.parse(JSON.stringify(t)), 'ev').game, t.game);
  assert.equal(restoreTable({ ...t, game: { ...t.game, players: [] } }, 'ev').game.phase, 'menu');
});

test('metinler', () => {
  const g = newGame('esli');
  const view = { ...g, me: 0, bid: 7 };
  assert.equal(teamName(view, 0), 'Sen ve Hüseyin');
  assert.equal(teamShort(view, 1), 'Onlar');
  assert.equal(moveText(view, { seat: 1, kind: 'call', value: 0, won: 2 }), 'İhale 7 ile Hüseyin’de.'.replace('’', "'"));
  assert.equal(moveText(view, { seat: 0, kind: 'trump', suit: 'H' }), 'Sen kozu kupa seçtin.');
  assert.ok(RULES.every((rule) => /^[^:]{3,20}: /.test(rule)));
  assert.ok(PLAY_SEO.title.length <= 60 && PLAY_SEO.description.length >= 120 && PLAY_SEO.description.length <= 160);
});

test('yarım el', () => assert.equal(trickOf(trick('H1 H2 H3 H4 D1'), 4).length, 1));
