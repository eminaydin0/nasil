import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PEOPLE, ledger, masaReducer, newMasa, readMasa, winnersOf } from '../src/lib/masa.js';

const run = (m, ...actions) => actions.reduce(masaReducer, m);
const open = () => run(newMasa('ev-1', ' Emin ', 'ABCDE'), { type: 'join', id: 'a', name: 'Ali' });
const win = (key, winners, players = ['ev-1', 'a']) => ({ type: 'result', key, game: 'batak', at: 1, players, winners });

test('masa: oturma, ad değişimi, doluluk, masayı kuran çıkarılamaz', () => {
  let m = open();
  assert.equal(m.people[0].name, 'Emin');
  assert.equal(run(m, { type: 'join', id: 'a', name: 'Ali' }), m, 'yinelenen selam bir şey değiştirmez');
  assert.equal(run(m, { type: 'join', id: 'a', name: 'Veli' }).people[1].name, 'Veli');
  assert.equal(run(m, { type: 'leave', id: 'ev-1' }), m);
  for (let i = 0; i < 20; i += 1) m = run(m, { type: 'join', id: `x${i}`, name: `X${i}` });
  assert.equal(m.people.length, MAX_PEOPLE);
});

test('istek: aynı oyuna ikinci dokunuş geri alır, oyun açılınca istekler silinir', () => {
  const m = run(open(), { type: 'wish', id: 'a', game: 'satranc' });
  assert.deepEqual(m.wishes, { a: 'satranc' });
  assert.deepEqual(run(m, { type: 'wish', id: 'a', game: 'satranc' }).wishes, {});
  assert.deepEqual(run(m, { type: 'wish', id: 'yok', game: 'batak' }), m);
  assert.deepEqual(run(m, { type: 'wish', id: 'a', game: 'poker' }), m);
  const playing = run(m, { type: 'pick', game: 'batak' });
  assert.deepEqual([playing.game, playing.wishes], ['batak', {}]);
  assert.equal(run(playing, { type: 'pick', game: null }).game, null);
});

test('defter: aynı maç bir kez yazılır, tek kişilik oyun yazılmaz, kalkan kişi defterde kalır', () => {
  let m = run(open(), win('1', ['a']), win('1', ['a']), win('2', ['a']), win('3', ['ev-1']), win('4', ['ev-1'], ['ev-1', null]));
  assert.deepEqual(ledger(m).map((r) => [r.name, r.wins, r.played]), [['Ali', 2, 3], ['Emin', 1, 3]]);
  m = run(m, { type: 'leave', id: 'a' });
  assert.equal(ledger(m)[0].name, 'Ali');
  const bot = run(open(), win('5', ['bot']), win('6', []));
  assert.deepEqual(bot.log.map((l) => [l.winners.length, l.draw]), [[0, false], [0, true]]);
  assert.deepEqual(ledger(run(m, { type: 'clear' })).map((r) => r.wins), [0]);
});

test('kazananlar: eşli oyunda iki ortak, en az puanlı oyun, bot', () => {
  assert.deepEqual(winnersOf([30, 12], ['ev-1', 'a', 'b', null]), ['ev-1', 'b']);
  assert.deepEqual(winnersOf([5, 9, 5], ['ev-1', 'a', 'b'], { lowest: true }), ['ev-1', 'b']);
  assert.deepEqual(winnersOf([1, 9], ['ev-1', null]), ['bot']);
});

test('kayıt: sağlam masa aynen döner, bozuk alanlar atılır', () => {
  const m = run(open(), win('1', ['a']), { type: 'pick', game: 'ish' });
  assert.deepEqual(readMasa(JSON.parse(JSON.stringify(m))), m);
  assert.equal(readMasa(null), null);
  assert.equal(readMasa({ code: 'kısa', people: [] }), null);
  const odd = readMasa({ ...m, game: 'poker', wins: { a: 'çok' }, wishes: { a: 'poker' }, log: [null] });
  assert.deepEqual([odd.game, odd.wins, odd.wishes, odd.log], [null, {}, {}, []]);
});
