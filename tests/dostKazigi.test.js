import test from 'node:test';
import assert from 'node:assert/strict';
import { allCards, applyMove, cardPoints, createDeck, getLegalMoves, nextRound, playMove, standings, startMatch, sumPoints } from '../src/lib/dostKazigi/engine.ts';
import { chooseMove } from '../src/lib/dostKazigi/bot.ts';
import { restoreTable, tableFor, tableReducer, viewFor } from '../src/lib/dostKazigi/table.ts';
import { atWhom, cardLabel, moveText, rankLabel, toWhom } from '../src/lib/dostKazigi/text.ts';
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
const ids = (cards) => cards.map((card) => card.id).join(' ');
const names = ['Ayşe', 'Mehmet', 'Hüseyin', 'Rıza'];
const people = (n) => names.slice(0, n).map((name) => ({ name, isBot: true }));
const newGame = (n, seed = 1, dealer = 0, maxRounds = 1) => startMatch({ players: people(n), maxRounds, dealer, deck: shuffle(createDeck(), seeded(seed)) });
/** Elle kurulmuş masa: sıra 0. oyuncuda. hands ve piles 'S5 H3' biçiminde */
function scene({ hands, piles, open = '', center = '', ...over }) {
  const g = newGame(hands.length);
  return { ...g, turn: 0, deck: [], open: cs(open), center: cs(center), players: g.players.map((p, i) => ({ ...p, hand: cs(hands[i]), pile: cs(piles?.[i] || '') })), ...over };
}
const asView = (game) => viewFor({ game, seats: game.players.map(() => null), away: [], match: 1, seq: 0, last: null, history: [] }, game.turn);

function assertDeck(game) {
  const cards = allCards(game);
  assert.equal(cards.length, 52);
  assert.equal(new Set(cards.map((x) => x.id)).size, 52);
}
function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) Object.values(Object.freeze(value)).forEach(freeze);
  return value;
}

test('deste 52 kart, toplam ceza 524', () => {
  assert.equal(new Set(createDeck().map((x) => x.id)).size, 52);
  assert.equal(sumPoints(createDeck()), 524);
  assert.deepEqual(cs('H3 S11 D12 C13 H1 S10 D2').map(cardPoints), [30, 20, 10, 10, 10, 10, 2]);
});

test('kurulum: ortada yan yana 4 açık kart, atılan yığın boş, herkeste 4, yığınlar boş, dağıtanın sağındaki başlar', () => {
  for (const n of [2, 3, 4]) {
    const g = newGame(n, 5, n - 1);
    assert.deepEqual([g.open.length, g.center.length], [4, 0]);
    assert.ok(g.players.every((p) => p.hand.length === 4 && p.pile.length === 0));
    assert.equal(g.turn, 0);
    assertDeck(g);
  }
  assert.throws(() => newGame(1));
});

test('ortadan kazık: yalnız üst kart eşleşir; üstte o sayıdan kaç kart varsa eldeki kartla seçilen rakibe gider', () => {
  const g = scene({ hands: ['H5 C13', 'S4', 'S6'], piles: ['', 'C9', ''], center: 'D13 D5 S5' });
  assert.deepEqual(getLegalMoves(g).map((m) => [m.type, m.cardId, m.target]), [['center', 'H5', 1], ['center', 'H5', 2]], 'alttaki kral eşleşmez');
  const { game: next, last } = playMove(g, { type: 'center', cardId: 'H5', target: 1 });
  assert.equal(ids(next.players[1].pile), 'C9 D5 S5 H5');
  assert.equal(ids(next.center), 'D13');
  assert.deepEqual([last.points, next.turn], [15, 1]);
});

test('açık 4 kartın her biri eşleşir; o sayıdan açık duranlar ve yığının üstü birlikte alınır', () => {
  const g = scene({ hands: ['H5 C13', 'S4', 'S6'], open: 'D5 D9 S5 D2', center: 'D13 C5' });
  assert.deepEqual(getLegalMoves(g).map((m) => [m.type, m.cardId, m.target]), [['center', 'H5', 1], ['center', 'H5', 2]]);
  const { game: next, last } = playMove(g, { type: 'center', cardId: 'H5', target: 2 });
  assert.deepEqual([ids(next.players[2].pile), ids(next.open), ids(next.center), last.points], ['D5 S5 C5 H5', 'D9 D2', 'D13', 20]);
});

test('açık kartlarla eşleşme yoksa kart atılan yığına gider, açık kartlar yerinde kalır', () => {
  const g = scene({ hands: ['H7 C13', 'S4'], open: 'D5 D9 S5 D2' });
  const next = applyMove(g, { type: 'discard', cardId: 'H7' });
  assert.deepEqual([ids(next.open), ids(next.center)], ['D5 D9 S5 D2', 'H7']);
});

test('kart rakibin üstünde bırakılır: o yığın 1 kart artar', () => {
  const g = scene({ hands: ['H9 C2', 'S4', 'S6'], piles: ['', 'D2 C9', 'S7'] });
  const next = applyMove(g, { type: 'pile', cardId: 'H9', source: 1, target: 1 });
  assert.equal(ids(next.players[1].pile), 'D2 C9 H9');
  assert.equal(ids(next.players[2].pile), 'S7');
});

test('rakipten alma: üstte o sayıdan kaç kart varsa hepsi eldeki kartla başka rakibe gider, puan da geçer', () => {
  const g = scene({ hands: ['H6 C2', 'S4', 'S9'], piles: ['', 'D6 D2 C6 S6', 'S7'] });
  const { game: next, last } = playMove(g, { type: 'pile', cardId: 'H6', source: 1, target: 2 });
  assert.equal(ids(next.players[1].pile), 'D6 D2', 'araya kart girmiş alttaki 6 kalır');
  assert.equal(ids(next.players[2].pile), 'S7 C6 S6 H6');
  assert.equal(last.points, 18);
});

test('2 kişide rakipten alınan kart başkasına gidemez, üstüne bırakılır', () => {
  const g = scene({ hands: ['H9', 'S4'], piles: ['', 'C9'] });
  assert.deepEqual(getLegalMoves(g), [{ type: 'pile', cardId: 'H9', source: 1, target: 1 }]);
});

test('eşleşme yoksa kart ortaya atılır; eşleşme varken bütün el için reddedilir', () => {
  const none = scene({ hands: ['H9 C2', 'S4', 'S6'], piles: ['D9 D7', '', ''], center: 'S2 S5' });
  assert.deepEqual(getLegalMoves(none).map((m) => m.type), ['discard', 'discard'], 'ortanın ve yığının altı eşleşme sayılmaz');
  const next = applyMove(none, { type: 'discard', cardId: 'H9' });
  assert.equal(ids(next.center), 'S2 S5 H9');
  assert.ok(next.players.every((p, i) => p.pile.length === (i ? 0 : 2)));
  const some = scene({ hands: ['H9 C2', 'S4', 'S6'], center: 'S9' });
  assert.equal(applyMove(some, { type: 'discard', cardId: 'H9' }), some);
  assert.equal(applyMove(some, { type: 'discard', cardId: 'C2' }), some);
});

test('kendi önünden alma: üstteki aynı sayılar eldeki kartla seçilen rakibe gider; kimse kendine kart koyamaz', () => {
  const g = scene({ hands: ['H3 C2', 'S4', 'S6'], piles: ['D7 D3 S3', 'C9', ''] });
  assert.deepEqual(getLegalMoves(g), [1, 2].map((target) => ({ type: 'pile', cardId: 'H3', source: 0, target })));
  const { game: next, last } = playMove(g, { type: 'pile', cardId: 'H3', source: 0, target: 2 });
  assert.deepEqual([ids(next.players[0].pile), ids(next.players[0].hand), ids(next.players[2].pile)], ['D7', 'C2', 'D3 S3 H3']);
  assert.deepEqual([last.kind, last.points], ['carry', 90]);
  const two = scene({ hands: ['H3', 'S4'], piles: ['S3', ''] });
  assert.deepEqual(getLegalMoves(two), [{ type: 'pile', cardId: 'H3', source: 0, target: 1 }]);
});

test('kendine kart koymak ve uydurma hamleler reddedilir', () => {
  const g = scene({ hands: ['H9 C2', 'S4', 'S6'], piles: ['D9', 'C9', ''], center: 'S9' });
  for (const move of [
    { type: 'center', cardId: 'H9', target: 0 },
    { type: 'center', cardId: 'C2', target: 1 },
    { type: 'pile', cardId: 'H9', source: 0, target: 0 },
    { type: 'pile', cardId: 'H9', source: 1, target: 0 },
    { type: 'pile', cardId: 'H9', source: 2, target: 1 },
    { type: 'pile', cardId: 'S4', source: 1, target: 1 },
    { type: 'yok', cardId: 'H9' },
  ]) assert.equal(applyMove(g, move), g, JSON.stringify(move));
});

test('2, 3 ve 4 kişilik maçlar biter: dağıtım sayısı 6/4/3, hep 52 kart, puan + orta = 524, state değişmez', () => {
  for (const [n, deals] of [[2, 6], [3, 4], [4, 3]]) {
    for (let seed = 1; seed <= 80; seed += 1) {
      const rng = seeded(seed * 31 + n);
      let g = freeze(newGame(n, seed, seed % n, 3));
      for (let round = 1; round <= 3; round += 1) {
        const before = g.players.map((p) => p.total);
        const starter = g.turn;
        assert.equal(starter, (g.dealer + 1) % n);
        let dealt = 1;
        let moves = 0;
        while (g.phase === 'playing') {
          const legal = getLegalMoves(g);
          const move = seed % 2 ? chooseMove(asView(g)) : legal[Math.floor(rng() * legal.length)];
          const played = playMove(g, move);
          assert.ok(played, 'geçersiz hamle');
          if (played.last.dealt) {
            dealt += 1;
            assert.equal(played.game.turn, starter, 'sıra kaldığı yerden sürer');
          }
          g = freeze(played.game);
          assertDeck(g);
          assert.ok((moves += 1) <= 48);
        }
        assert.equal(moves, 48);
        assert.equal(dealt, deals);
        assert.equal(g.players.reduce((s, p) => s + sumPoints(p.pile), 0) + sumPoints([...g.open, ...g.center]), 524);
        assert.deepEqual(g.players.map((p, i) => p.total - before[i]), g.players.map((p) => sumPoints(p.pile)));
        assert.equal(g.phase, round === 3 ? 'matchEnd' : 'roundEnd');
        if (round < 3) {
          const dealer = g.dealer;
          g = freeze(nextRound(g, shuffle(createDeck(), rng)));
          assert.equal(g.dealer, (dealer + 1) % n);
        }
      }
      assert.equal(nextRound(g, createDeck()), g);
    }
  }
});

test('adisyon: en az puan üstte, birincilik paylaşılır', () => {
  const rows = standings([40, 12, 12, 90].map((total, id) => ({ id, name: names[id], isBot: true, hand: [], pile: [], total })));
  assert.deepEqual(rows.map((r) => [r.seat, r.best, r.worst]), [[1, true, false], [2, true, false], [0, false, false], [3, false, true]]);
});

test('bot: en çok puan ekler, eşitse puanı düşük rakibe atar', () => {
  const g = scene({ hands: ['H3 C5', 'S4', 'S6'], piles: ['', 'D10', 'C2 D5'], center: 'S5 S3' });
  assert.deepEqual(chooseMove(asView(g)), { type: 'center', cardId: 'H3', target: 2 });
});

test('bot: puanı en düşük rakibi rahatlatmaz, önde olmayandan alıp düşük olana verir', () => {
  const low = scene({ hands: ['H11', 'S4', 'S6'], piles: ['', 'C11', 'D13 C13 D10'] });
  assert.deepEqual(chooseMove(asView(low)), { type: 'pile', cardId: 'H11', source: 1, target: 1 });
  const high = scene({ hands: ['H11', 'S4', 'S6'], piles: ['', 'D3 C11', 'D2'] });
  assert.deepEqual(chooseMove(asView(high)), { type: 'pile', cardId: 'H11', source: 1, target: 2 });
});

test('bot: kendi önündeki pahalı kartlardan kurtulmayı öne alır', () => {
  const g = scene({ hands: ['H3 C10', 'S4', 'S6'], piles: ['D3', 'D10 S10', 'C2'] });
  assert.deepEqual(chooseMove(asView(g)), { type: 'pile', cardId: 'H3', source: 0, target: 2 });
});

test('bot: kazık yoksa ortaya en ucuz kartı atar', () => {
  const g = scene({ hands: ['H10 C3 S4', 'S6'], center: 'S5' });
  assert.deepEqual(chooseMove(asView(g)), { type: 'discard', cardId: 'S4' });
});

test('bot rakip elini ve desteyi göremez', () => {
  const g = newGame(3, 77);
  const text = JSON.stringify(asView(g));
  for (const card of [...g.deck, ...g.players.filter((_, i) => i !== g.turn).flatMap((p) => p.hand)]) assert.equal(text.includes(`"${card.id}"`), false, card.id);
});

test('masa: boş yere bot oturur, misafir yalnız kendi elini görür, aynı hamle iki kez işlemez', () => {
  let t = tableReducer(restoreTable(null, 'ev'), { type: 'size', size: 3 });
  assert.deepEqual(t.game.phase, 'menu');
  t = tableReducer(t, { type: 'seat', id: 'ece', name: ' Ece ' });
  t = tableReducer(t, { type: 'start', match: 7, deck: shuffle(createDeck(), seeded(2)), dealer: 0 });
  assert.deepEqual(t.seats, ['ev', 'ece', null]);
  const { view } = tableFor(t, 'ece');
  assert.equal(ids(view.players[1].hand), ids(t.game.players[1].hand));
  assert.deepEqual([view.players[0].hand, view.players[0].handCount, 'deck' in view], [[], 4, false]);
  assert.equal(tableFor(t, 'yabanci').view, null);

  const move = { type: 'play', match: 7, seq: 0, seat: 1, move: getLegalMoves(view)[0] };
  assert.equal(tableReducer(t, { ...move, seat: 0 }), t);
  const once = tableReducer(t, move);
  assert.equal(once.seq, 1);
  assert.equal(tableReducer(once, move), once);

  const left = tableReducer(t, { type: 'leave', id: 'ece' });
  assert.equal(viewFor(left, 0).players[1].away, true);
  assert.equal(viewFor(tableReducer(left, { type: 'seat', id: 'ece', name: 'Ece' }), 0).players[1].away, false);
});

test('çetele: her tur bitince o turun puanları yazılır, toplamla tutar', () => {
  const rng = seeded(8);
  let t = tableReducer(tableReducer(restoreTable(null, 'ev'), { type: 'rounds', rounds: 10 }), { type: 'start', match: 3, deck: shuffle(createDeck(), rng), dealer: 1 });
  assert.equal(t.game.maxRounds, 10);
  for (let round = 1; round <= 2; round += 1) {
    while (t.game.phase === 'playing') t = tableReducer(t, { type: 'play', match: 3, seq: t.seq, seat: t.game.turn, move: chooseMove(viewFor(t, t.game.turn)) });
    assert.equal(t.history.length, round);
    assert.deepEqual(t.game.players.map((p) => p.total), t.game.players.map((_, i) => t.history.reduce((s, r) => s + r[i], 0)));
    assert.deepEqual(viewFor(t, 0).history, t.history);
    t = tableReducer(t, { type: 'nextRound', deck: shuffle(createDeck(), rng) });
  }
  assert.equal(tableReducer(t, { type: 'start', match: 4, deck: createDeck(), dealer: 0 }).history.length, 0);
});

test('kayıt: sağlam oyun geri gelir, kartı eksik ya da eski biçimli kayıt menüye döner', () => {
  const t = tableReducer(restoreTable(null, 'ev'), { type: 'start', match: 1, deck: createDeck(), dealer: 0 });
  assert.deepEqual(restoreTable(JSON.parse(JSON.stringify(t)), 'ev'), t);
  assert.equal(restoreTable({ ...t, game: { ...t.game, deck: t.game.deck.slice(1) } }, 'ev').game.phase, 'menu');
  assert.equal(restoreTable({ ...t, game: { status: 'play', center: ['3S'] } }, 'ev').game.phase, 'menu');
});

test('Türkçe ekler ve cümleler', () => {
  assert.deepEqual(['Ayşe', 'Mehmet', 'Hüseyin', 'Rıza', 'Oyuncu 2', 'Oyuncu 3', 'Oğuz'].map(toWhom), ["Ayşe'ye", "Mehmet'e", "Hüseyin'e", "Rıza'ya", "Oyuncu 2'ye", "Oyuncu 3'e", "Oğuz'a"]);
  assert.deepEqual(['Ayşe', 'Mehmet', 'Rıza'].map(atWhom), ["Ayşe'de", "Mehmet'te", "Rıza'da"]);
  assert.equal(cardLabel(c('H5')), 'Kupa 5, 5 puan');
  assert.deepEqual(cs('S1 S11 S12 S13').map(rankLabel), ['A', 'J', 'Q', 'K']);
  assert.equal(moveText({ players: people(2), me: 1 }, { seat: 0, target: -1, kind: 'discard', cards: cs('C13'), points: 10, dealt: false }), 'Ayşe ortaya Sinek Kral attı.');
  const last = { seat: 0, target: 1, kind: 'center', cards: cs('S3 H3'), points: 60, dealt: false };
  const players = people(3);
  assert.equal(moveText({ players, me: 2 }, last), "Ayşe, Mehmet'e 60 puan kazık attı!");
  assert.equal(moveText({ players, me: 1 }, last), 'Ayşe, sana 60 puan kazık attı!');
  assert.equal(moveText({ players, me: 0 }, last), "Sen, Mehmet'e 60 puan kazık attın!");
});

test('koltuklar: seçilen düzenle başlar, kişi sayısı azalınca herkes masada kalır', () => {
  let t = restoreTable(null, 'ev');
  t = tableReducer(t, { type: 'seat', id: 'ece', name: 'Ece' });
  t = tableReducer(t, { type: 'order', order: [null, 'ev', 'x', 'ece'] });
  const on = tableReducer(t, { type: 'start', match: 1, deck: createDeck(), dealer: 0 });
  assert.deepEqual(on.seats, [null, 'ev', null, 'ece']);
  assert.deepEqual(tableFor(tableReducer(t, { type: 'size', size: 2 }), 'ece').sitters.map((s) => s.id), ['ece', 'ev']);
});
