import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addBot, addPlayer, bestRows, claim, drawNext, freshPrizes, missingFor, newTable, openPrize, redeal, sanitizeTable, startGame,
} from '../src/lib/tombalaGame.js';
import { cardNumbers } from '../src/lib/tombala.js';

const rowNumbers = (card, r) => card.rows[r].filter((n) => n !== null);

test('herkese kart dağıtılır, oyun tombalaya kadar sürer', () => {
  let t = startGame({ ...newTable('h'), each: 2 });
  assert.ok(t.players.every((p) => p.cards.length === 2));
  while (t.phase === 'play') t = drawNext(t);
  assert.equal(t.phase, 'over');
  assert.equal(openPrize(t), null);
  assert.ok(t.prizes[1].at <= t.prizes[2].at && t.prizes[2].at <= t.prizes[3].at);
  for (const id of t.prizes[3].who) assert.equal(bestRows(t.players.find((p) => p.id === id), t.drawn), 3);
  assert.equal(freshPrizes(t)[0].k, 3);
  assert.equal(drawNext(t), t);
});

test('aynı sayıda çinko yapanlar paylaşır, sonra gelen alamaz', () => {
  const base = startGame({ ...newTable('h'), manual: true, players: [] });
  const card = startGame({ ...newTable('h') }).players[0].cards[0];
  const p = (id) => ({ id, name: id, kind: 'remote', cards: [card] });
  let t = { ...base, players: [p('a'), p('b'), p('c')], drawn: rowNumbers(card, 0) };
  t = claim(claim(t, 'a'), 'b');
  assert.deepEqual(t.prizes[1].who, ['a', 'b']);
  t = claim({ ...t, drawn: [...t.drawn, rowNumbers(card, 1)[0]] }, 'c');
  assert.deepEqual(t.prizes[1].who, ['a', 'b']);
});

test('satır dolmadan çinko denirse ödül verilmez', () => {
  let t = startGame({ ...newTable('h'), manual: true });
  t = { ...t, drawn: rowNumbers(t.players[0].cards[0], 0).slice(0, 4) };
  assert.equal(claim(t, 'h'), t);
  assert.equal(missingFor(t.players[0], t.drawn, 1), 1);
  assert.equal(missingFor(t.players[0], t.drawn, 3), 11);
});

test('elle kapatmada çinkoyu söylemeyen insana otomatik yazılmaz', () => {
  let t = startGame({ ...newTable('h'), manual: true });
  t = { ...t, players: [t.players[0]] };
  for (let i = 0; i < 90; i += 1) t = drawNext(t);
  assert.deepEqual(t.prizes, {});
  assert.equal(claim(t, 'h').phase, 'over');
});

test('oyun ortasında gelen kartsız bekler, sonraki oyunda kart alır', () => {
  let t = addPlayer(startGame(newTable('h')), { id: 'x', name: '  Ece  ', kind: 'remote' });
  assert.deepEqual(t.players.at(-1), { id: 'x', name: 'Ece', kind: 'remote', cards: [] });
  assert.equal(missingFor(t.players.at(-1), [], 1), Infinity);
  assert.equal(startGame(t).players.at(-1).cards.length, 1);
  for (let i = 0; i < 20; i += 1) t = addBot(t);
  assert.ok(t.players.length <= 12);
});

test('kart yalnızca ilk sayıdan önce değişir', () => {
  const t = startGame(newTable('h'));
  assert.notDeepEqual(cardNumbers(redeal(t, 'h').players[0].cards[0]), cardNumbers(t.players[0].cards[0]));
  const later = drawNext(t);
  assert.equal(redeal(later, 'h'), later);
});

test('kayıt ve ağdan gelen durum doğrulanır', () => {
  assert.equal(sanitizeTable(null, 'h').players[0].id, 'h');
  const t = drawNext(startGame(newTable('h')));
  assert.deepEqual(sanitizeTable(JSON.parse(JSON.stringify(t)), 'h'), t);
  const bad = sanitizeTable({ players: [{ id: 'a', kind: 'hack' }, { id: 'b', kind: 'bot', cards: [{}] }], drawn: [1, 1, 99], prizes: { 1: { who: ['yok'] } } }, 'h');
  assert.deepEqual(bad.players, [{ id: 'b', name: '', kind: 'bot', cards: [] }]);
  assert.deepEqual([bad.drawn, bad.prizes], [[1], {}]);
});
