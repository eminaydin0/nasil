import test from 'node:test';
import assert from 'node:assert/strict';
import { allCards, createDeck, leader, nextRound, outcome, playCard, scoreRound, startMatch, teamOf } from '../src/lib/pisti/engine.ts';
import { chooseCard } from '../src/lib/pisti/bot.ts';
import { restoreTable, tableFor, tableReducer, validGame, viewFor } from '../src/lib/pisti/table.ts';
import { moveText, teamName, teamShort } from '../src/lib/pisti/text.ts';
import { moveMs } from '../src/lib/pisti/config.ts';
import { RULES, PLAY_SEO } from '../src/lib/pisti/guide.js';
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
const people = (n) => ['Ayşe', 'Mehmet', 'Hüseyin', 'Rıza'].slice(0, n).map((name) => ({ name, isBot: true }));
const newGame = (n = 2, seed = 1, target = 101) => startMatch({ players: people(n), target, dealer: 0, deck: shuffle(createDeck(), seeded(seed)) });
/** Elle kurulmuş masa: sıra 0. oyuncuda, deste boş. */
function scene({ hands, center = '', hidden = 0, won = ['', ''], ...over }) {
  const g = newGame(hands.length);
  return { ...g, turn: 0, deck: [], center: cs(center), hidden, players: g.players.map((p, i) => ({ ...p, hand: cs(hands[i]) })), teams: g.teams.map((t, i) => ({ ...t, won: cs(won[i]), pistis: [] })), ...over };
}

test('açılış: ortada 4 kart, herkese 4 kart, açık kart Vale değil', () => {
  for (let seed = 1; seed <= 300; seed += 1) {
    for (const n of [2, 4]) {
      const g = newGame(n, seed);
      assert.equal(g.center.length, 4);
      assert.equal(g.hidden, 3);
      assert.notEqual(g.center[3].rank, 11);
      assert.deepEqual(g.seen, [g.center[3]]);
      assert.ok(g.players.every((p) => p.hand.length === 4));
      assert.equal(g.deck.length, 48 - 4 * n);
      assert.equal(new Set(allCards(g).map((card) => card.id)).size, 52);
      assert.equal(g.turn, 1);
    }
  }
});

test('eşleşen kart ortayı alır, Vale her şeyi alır, tutmayan kart ortada kalır', () => {
  assert.deepEqual(outcome(cs('S5 H9'), c('D9')), { kind: 'take', points: 0 });
  assert.deepEqual(outcome(cs('S5 H9'), c('D11')), { kind: 'take', points: 0 });
  assert.deepEqual(outcome(cs('S5 H9'), c('D8')), { kind: 'drop', points: 0 });
  assert.deepEqual(outcome([], c('D11')), { kind: 'drop', points: 0 });
});

test('pişti 10, Vale üstüne Vale 20; Valeyle tek kartı almak pişti değil', () => {
  assert.deepEqual(outcome(cs('H9'), c('D9')), { kind: 'pisti', points: 10 });
  assert.deepEqual(outcome(cs('H11'), c('D11')), { kind: 'pisti', points: 20 });
  assert.deepEqual(outcome(cs('H9'), c('D11')), { kind: 'take', points: 0 });
  assert.deepEqual(outcome(cs('H11'), c('D9')), { kind: 'drop', points: 0 });
});

test('alınan kartlar takıma yazılır, kapalı kartlar da gider', () => {
  const g = scene({ hands: ['D9 S2', 'C4 C5'], center: 'S3 S4 S6 H9', hidden: 3 });
  const { game, last } = playCard(g, 'D9');
  assert.equal(last.kind, 'take');
  assert.equal(last.count, 5);
  assert.equal(game.teams[0].won.length, 5);
  assert.equal(game.center.length, 0);
  assert.equal(game.hidden, 0);
  assert.equal(game.lastTaker, 0);
  assert.equal(game.turn, 1);
  assert.equal(playCard(g, 'C4'), null, 'elinde olmayan kart oynanmaz');
});

test('kapalı kartları yalnız ortayı ilk alan görür; yeni elde sıfırlanır', () => {
  let t = tableReducer(tableReducer(restoreTable(null, 'ev-1'), { type: 'seat', id: 'tel-1', name: 'Ece' }), { type: 'start', match: 1, deck: shuffle(createDeck(), seeded(4)), dealer: 0 });
  const buried = t.game.center.slice(0, 3);
  while (t.game.hidden) {
    const { turn, players, center } = t.game;
    assert.deepEqual([viewFor(t, 0).found, viewFor(t, 1).found], [[], []], 'alınmadan kimse görmez');
    const card = players[turn].hand.find((x) => outcome(center, x).kind !== 'drop') ?? players[turn].hand[0];
    t = tableReducer(t, { type: 'play', match: 1, seq: t.seq, seat: turn, cardId: card.id });
  }
  const taker = t.last.seat;
  assert.equal(t.last.found, 3);
  assert.deepEqual(viewFor(t, taker).found, buried);
  assert.deepEqual(viewFor(t, 1 - taker).found, []);
  const other = JSON.stringify(viewFor(t, 1 - taker));
  for (const card of buried) assert.equal(other.includes(`"${card.id}"`), false, 'rakibe gönderilmez');
  assert.deepEqual(viewFor(restoreTable(JSON.parse(JSON.stringify(t)), 'ev-1'), taker).found, buried, 'sayfa yenilense de durur');
  assert.equal(nextRound({ ...t.game, phase: 'roundEnd' }, shuffle(createDeck(), seeded(5))).found, null);
});

test('el sonu: ortada kalan kartlar son alana gider ve el puanlanır', () => {
  const g = scene({ hands: ['S2', 'C4'], center: 'H8', lastTaker: 0, turn: 0, won: ['S1 H1 D10 C2 S11', 'H5'] });
  const a = playCard(g, 'S2');
  assert.equal(a.scores, null);
  const b = playCard(a.game, 'C4');
  assert.equal(b.last.sweep, 0);
  assert.equal(b.game.center.length, 0);
  assert.equal(b.game.teams[0].won.length, 8);
  // 2 As + 1 Vale + Sinek 2 (2) + Karo 10 (3) + en çok kart (3) = 11
  assert.equal(b.scores[0].sum, 11);
  assert.equal(b.scores[1].sum, 0);
  assert.equal(b.game.teams[0].total, 11);
  assert.equal(b.game.phase, 'roundEnd');
});

test('kart sayısı eşitse en çok kart puanı yazılmaz', () => {
  const [a, b] = scoreRound([{ won: cs('S1 S2'), pistis: [10, 20], total: 0 }, { won: cs('H3 H4'), pistis: [], total: 0 }]);
  assert.equal(a.most + b.most, 0);
  assert.equal(a.sum, 31);
});

test('hedefe ulaşan kazanır; eşitlikte maç sürer', () => {
  const base = scene({ hands: ['S2', 'C4'], center: 'H8', lastTaker: 1, target: 51 });
  const won = { ...base, teams: [{ won: [], pistis: [], total: 50 }, { won: [], pistis: [], total: 49 }] };
  const end = playCard(playCard(won, 'S2').game, 'C4');
  // Onlar 3 kartı ve Sinek... yok: yalnız en çok kart (3) → 52
  assert.equal(end.game.teams[1].total, 52);
  assert.equal(end.game.phase, 'matchEnd');
  assert.equal(leader(end.game.teams), 1);
  const tied = { ...base, lastTaker: -1, teams: [{ won: [], pistis: [], total: 60 }, { won: [], pistis: [], total: 60 }] };
  assert.equal(playCard(playCard(tied, 'S2').game, 'C4').game.phase, 'roundEnd');
});

test('botlar maçı bitirir: kart kaybolmaz, bir elde 13 + pişti puanı dağıtılır', () => {
  for (const [n, pairs] of [[2, false], [3, false], [4, false], [4, true]]) {
    for (let seed = 1; seed <= 40; seed += 1) {
      const rnd = seeded(seed * 7);
      let table = tableReducer(restoreTable({ size: n, pairs, target: 51 }, 'ev-1'), { type: 'start', match: 1, deck: shuffle(createDeck(), rnd), dealer: seed });
      let guard = 0;
      while (table.game.phase !== 'matchEnd') {
        guard += 1;
        assert.ok(guard < 5000);
        if (table.game.phase === 'roundEnd') {
          const scores = table.history.at(-1);
          const total = (key) => scores.reduce((sum, score) => sum + score[key], 0);
          assert.equal(scores.length, pairs ? 2 : n);
          assert.equal(total('sum') - total('pisti') - total('most'), 4 + 4 + 2 + 3, 'As, Vale, Sinek 2, Karo 10');
          assert.equal(total('cards'), 52);
          table = tableReducer(table, { type: 'nextRound', deck: shuffle(createDeck(), rnd) });
          continue;
        }
        const seat = table.game.turn;
        const view = viewFor(table, seat);
        assert.ok(view.players.every((p, i) => i === seat || p.hand.length === 0), 'rakip eli görünmez');
        assert.equal(new Set(allCards(table.game).map((card) => card.id)).size, 52);
        const cardId = chooseCard(view, seat % 2 ? 'acemi' : 'usta', rnd);
        const next = tableReducer(table, { type: 'play', match: 1, seq: table.seq, seat, cardId });
        assert.notEqual(next, table);
        assert.ok(moveMs(next.last) > 0);
        table = next;
      }
      assert.ok(Math.max(...table.game.teams.map((t) => t.total)) >= 51);
      assert.ok(validGame(table.game));
    }
  }
});

test('usta bot acemiyi yener', () => {
  let usta = 0;
  for (let seed = 1; seed <= 400; seed += 1) {
    const rnd = seeded(seed * 13);
    let game = startMatch({ players: people(2), target: 9999, dealer: seed, deck: shuffle(createDeck(), rnd) });
    const table = () => ({ game, seats: [null, null], away: [], match: 1, seq: 0, last: null, history: [] });
    while (game.phase === 'playing') game = playCard(game, chooseCard(viewFor(table(), game.turn), game.turn === 0 ? 'usta' : 'acemi', rnd)).game;
    usta += game.teams[0].total - game.teams[1].total;
  }
  assert.ok(usta > 0, `usta farkı ${usta}`);
});

test('bot: pişti fırsatını kaçırmaz, Valeyi tek karta harcamaz', () => {
  const view = (hand, center, extra = {}) => {
    const g = scene({ hands: [hand, 'C4'], center, ...extra });
    return viewFor({ game: { ...g, seen: cs(center) }, seats: [null, null], away: [], match: 1, seq: 0, last: null, history: [] }, 0);
  };
  assert.equal(chooseCard(view('D9 S11 S3', 'H9')), 'D9');
  assert.equal(chooseCard(view('S11 S3 D6', 'H9'), 'usta', seeded(1)) === 'S11', false);
  assert.equal(chooseCard(view('S11 S3', 'H9 H2 H5 C1')), 'S11');
});

test('masa: aynı hamle iki kez sayılmaz, sırası gelmeyen oynayamaz', () => {
  let table = tableReducer(restoreTable(null, 'ev-1'), { type: 'start', match: 5, deck: shuffle(createDeck(), seeded(3)), dealer: 1 });
  assert.equal(table.game.turn, 0);
  const cardId = table.game.players[0].hand[0].id;
  const played = tableReducer(table, { type: 'play', match: 5, seq: 0, seat: 0, cardId });
  assert.equal(played.seq, 1);
  assert.equal(tableReducer(played, { type: 'play', match: 5, seq: 0, seat: 0, cardId }), played);
  assert.equal(tableReducer(table, { type: 'play', match: 5, seq: 0, seat: 1, cardId: table.game.players[1].hand[0].id }), table);
  assert.equal(tableReducer(table, { type: 'play', match: 4, seq: 0, seat: 0, cardId }), table);
});

test('masa: misafir oturur, üçüncü kişiyle masa dörde çıkar, yalnız kendi elini görür', () => {
  let table = restoreTable(null, 'ev-1');
  assert.equal(table.size, 2);
  table = tableReducer(table, { type: 'seat', id: 'tel-1', name: '  Zeynep  ' });
  assert.deepEqual(table.humans.map((h) => h.name), ['', 'Zeynep']);
  assert.equal(table.size, 2);
  table = tableReducer(table, { type: 'seat', id: 'tel-2', name: 'Can' });
  assert.equal(table.size, 4);
  assert.equal(tableReducer(table, { type: 'size', size: 2 }).size, 4);
  table = tableReducer(table, { type: 'start', match: 1, deck: shuffle(createDeck(), seeded(9)), dealer: 0 });
  assert.deepEqual(table.seats, ['ev-1', 'tel-1', 'tel-2', null]);
  const guest = tableFor(table, 'tel-1');
  assert.equal(guest.view.me, 1);
  assert.equal(guest.view.players[1].hand.length, 4);
  assert.equal(guest.view.players[0].hand.length, 0);
  assert.equal(guest.view.center.length, 1, 'kapalı kartlar misafire gitmez');
  assert.equal(JSON.stringify(guest).includes(table.game.center[0].id + '"'), false);
  assert.equal(tableFor(table, 'yabanci').view, null);
  // Kayıttan geri gelir
  const again = restoreTable(JSON.parse(JSON.stringify(table)), 'ev-1');
  assert.equal(again.seq, table.seq);
  assert.equal(again.game.phase, 'playing');
  assert.equal(restoreTable({ ...table, game: { ...table.game, deck: [] } }, 'ev-1').game.phase, 'menu');
});

test('metin: takım adları ve duyurular', () => {
  const table = tableReducer(restoreTable({ size: 4 }, 'ev-1'), { type: 'start', match: 1, deck: shuffle(createDeck(), seeded(2)), dealer: 0 });
  const view = viewFor(table, 0);
  assert.equal(teamOf(2), 0);
  assert.equal(teamName(view, 0), 'Sen ve Hüseyin');
  assert.equal(teamName(view, 1), 'Ayşe ve Mehmet');
  assert.equal(teamShort(view, 1), 'Onlar');
  assert.equal(moveText(view, { seat: 0, card: c('H9'), kind: 'pisti', count: 2, points: 10, dealt: false, sweep: -1 }), 'Sen Kupa 9 ile pişti yaptın: 10 puan!');
  assert.equal(moveText(view, { seat: 1, card: c('S11'), kind: 'take', count: 6, points: 0, dealt: false, sweep: -1 }), 'Ayşe Maça Vale ile ortadaki 5 kartı aldı.');
  assert.equal(moveText(view, { seat: 1, card: c('D1'), kind: 'drop', count: 0, points: 0, dealt: false, sweep: -1 }), 'Ayşe Karo As attı.');
});

test('sayfa metni: başlık 60, açıklama 160 karakteri geçmez', () => {
  assert.ok(`${PLAY_SEO.title} | Kuralı Ne`.length <= 62, `${PLAY_SEO.title.length}`);
  assert.ok(PLAY_SEO.description.length >= 120 && PLAY_SEO.description.length <= 160, `${PLAY_SEO.description.length}`);
  assert.ok(RULES.every((rule) => rule.includes(':')));
});

test('koltuklar: masayı kuran eşleri seçer, misafir yalnız botun yerine geçer', () => {
  const ids = (t) => tableFor(t, 'x').sitters.map((s) => s.id);
  let t = restoreTable({ size: 4, pairs: true }, 'ev');
  for (const id of ['a', 'b']) t = tableReducer(t, { type: 'seat', id, name: id });
  assert.deepEqual(ids(t), ['ev', 'a', 'b', null]);
  t = tableReducer(t, { type: 'order', order: ['ev', 'b', 'a', null] });
  assert.equal(tableReducer(t, { type: 'sit', id: 'b', seat: 0 }).order[0], 'ev');
  t = tableReducer(t, { type: 'sit', id: 'b', seat: 3 });
  assert.deepEqual(ids(t), ['ev', null, 'a', 'b']);
  t = restoreTable(JSON.parse(JSON.stringify(t)), 'ev');
  const on = tableReducer(t, { type: 'start', match: 1, deck: createDeck(), dealer: 0 });
  assert.deepEqual(on.seats, ['ev', null, 'a', 'b']);
  assert.equal(teamName(viewFor(on, 0), 0), 'Sen ve a');
  assert.equal(tableReducer(on, { type: 'sit', id: 'b', seat: 1 }), on, 'maçta yer değişmez');
  t = tableReducer(tableReducer(t, { type: 'leave', id: 'a' }), { type: 'seat', id: 'c', name: 'c' });
  assert.deepEqual(ids(t), ['ev', 'c', null, 'b']);
});

test('tekli: üç ve dört kişi herkes kendine; gelen oldukça masa büyür', () => {
  let t = tableReducer(restoreTable(null, 'ev'), { type: 'size', size: 3 });
  for (const id of ['a', 'b', 'c']) t = tableReducer(t, { type: 'seat', id, name: 'Ayşe' });
  assert.deepEqual([t.size, t.pairs], [4, false]);
  t = tableReducer(t, { type: 'start', match: 1, deck: createDeck(), dealer: 0 });
  assert.equal(t.game.teams.length, 4);
  assert.equal(teamShort(viewFor(t, 0), 0), 'Sen');
  assert.deepEqual([tableReducer(t, { type: 'pairs', pairs: true }).size, leader([{ total: 5 }, { total: 9 }, { total: 9 }]), leader([{ total: 5 }, { total: 2 }, { total: 9 }])], [4, -1, 2]);
  assert.equal(tableFor(tableReducer(restoreTable({ size: 3, pairs: false }, 'ev'), { type: 'name', id: 'ev', name: 'ayşe' }), 'x').sitters.some((s) => s.name === 'Ayşe'), false, 'bot adaş olmaz');
});
