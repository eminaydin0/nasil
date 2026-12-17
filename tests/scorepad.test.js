import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addRound, handCount, isFinished, isOut, leaderIndexes, newPad, okeyRound, quickAdd,
  ranking, rematch, removeRound, sanitizePad, totals, updateRound,
} from '../src/lib/scorepad.js';

const play = (variant, extra = {}) => ({ ...newPad(variant), phase: 'play', ...extra });

test('101: en düşük toplam önde, ceza satırı el sayılmaz', () => {
  let pad = play('101', { limit: 5 });
  pad = addRound(pad, [-101, 40, 202, 15]);
  pad = addRound(pad, [101, 0, 0, 0], { pen: true });
  assert.deepEqual(totals(pad), [0, 40, 202, 15]);
  assert.deepEqual(leaderIndexes(pad), [0]);
  assert.equal(handCount(pad), 1);
  assert.equal(ranking(pad)[3].total, 202);
});

test('101: el sınırı dolunca biter, sınırsızda bitmez', () => {
  let pad = play('101', { limit: 5 });
  for (let i = 0; i < 4; i += 1) pad = addRound(pad, [1, 2, 3, 4]);
  assert.equal(pad.phase, 'play');
  pad = addRound(pad, [1, 2, 3, 4]);
  assert.equal(pad.phase, 'over');
  let free = play('101', { limit: 0 });
  for (let i = 0; i < 30; i += 1) free = addRound(free, [1, 2, 3, 4]);
  assert.equal(isFinished(free), false);
});

test('düşmeli okey: kaybedenden düşer, sıfırlanan çıkar, son kalan kazanır', () => {
  let pad = play('okey', { start: 4, names: ['A', 'B', 'C'], wins: [0, 0, 0] });
  pad = okeyRound(pad, 0, 2);
  assert.deepEqual(totals(pad), [4, 2, 2]);
  pad = okeyRound(pad, 1, 4);
  assert.deepEqual(totals(pad), [0, 2, 0]);
  assert.ok(isOut(pad, totals(pad)[0]));
  assert.equal(pad.phase, 'over');
  assert.deepEqual(leaderIndexes(pad), [1]);
});

test('düzeltme ve silme toplamı yeniden hesaplar', () => {
  let pad = addRound(addRound(play('batak'), [5, 3, 2, 3]), [-4, 6, 4, 3]);
  pad = updateRound(pad, 0, [8, 3, 1, 1]);
  assert.deepEqual(totals(pad), [4, 9, 5, 4]);
  assert.deepEqual(totals(removeRound(pad, 1)), [8, 3, 1, 1]);
});

test('artı/eksi basışları tek satırda birikir', () => {
  let pad = play('skor');
  pad = quickAdd(quickAdd(quickAdd(pad, 0, 1), 0, 1), 1, -1);
  assert.equal(pad.rounds.length, 1);
  assert.deepEqual(totals(pad), [2, -1]);
  pad = quickAdd(addRound(pad, [10, 0]), 1, 1);
  assert.equal(pad.rounds.length, 3);
});

test('rövanş kazanana bir yazar, herkes eşitse yazmaz', () => {
  const won = rematch(addRound(play('101'), [10, -101, 20, 30]));
  assert.deepEqual(won.wins, [0, 1, 0, 0]);
  assert.equal(won.rounds.length, 0);
  assert.deepEqual(rematch(addRound(play('101'), [5, 5, 5, 5])).wins, [0, 0, 0, 0]);
});

test('bozuk kayıt güvenli duruma döner', () => {
  assert.deepEqual(sanitizePad('101', 'x'), newPad('101'));
  assert.deepEqual(sanitizePad('101', { names: ['tek'] }), newPad('101'));
  const pad = sanitizePad('skor', { phase: 'play', names: ['A', 'B'], rounds: [{ s: ['7', null] }, null], wins: [-3] });
  assert.deepEqual(totals(pad), [7, 0]);
  assert.deepEqual(pad.wins, [0, 0]);
});
