import test from 'node:test';
import assert from 'node:assert/strict';
import { closeRound, nextLetter, roundScores, sanitizeTable, seat, startsWith, submit, toggleReject } from '../src/lib/ishGame.js';
import { playerTotal } from '../src/lib/isimSehirHayvan.js';

function table() {
  let t = sanitizeTable({ categories: ['İsim', 'Şehir'] }, 'a');
  t = seat(seat(t, { id: 'b', name: 'Ece', kind: 'remote' }), { id: 'c', name: 'Can', kind: 'remote' });
  return { ...nextLetter(t, 1000), letter: 'İ' };
}

test('farklı cevap 10, aynı cevap 5, boş ve yanlış harf 0', () => {
  let t = table();
  t = submit(t, 'a', ['İrem', 'İstanbul']);
  t = submit(t, 'b', ['  irem ', 'İzmir']);
  t = submit(t, 'c', ['Ali', '']);
  const s = roundScores(t);
  assert.deepEqual([s.a.points, s.b.points, s.c.points], [[5, 10], [5, 10], [0, 0]]);
});

test('reddedilen cevap puan almaz, eşi 10 alır', () => {
  let t = submit(submit(table(), 'a', ['İrem', '']), 'b', ['İrem', '']);
  t = toggleReject(t, 'b', 0);
  assert.equal(roundScores(t).a.total, 10);
  assert.equal(roundScores(t).b.total, 0);
  assert.equal(roundScores(toggleReject(t, 'b', 0)).b.total, 5);
});

test('Türkçe I ve İ ayrı harftir', () => {
  assert.ok(startsWith('ısparta', 'I'));
  assert.ok(!startsWith('istanbul', 'I'));
  assert.ok(startsWith('istanbul', 'İ'));
});

test('tur kapanınca toplama yazılır, kâğıt puanı elle girilir', () => {
  let t = closeRound(submit(table(), 'a', ['İrem', 'İzmir']));
  assert.equal(t.phase, 'score');
  t = closeRound({ ...nextLetter(t, 0) }, [15, 20, 5]);
  assert.equal(playerTotal(t.rounds, 'a'), 35);
  assert.equal(playerTotal(t.rounds, 'c'), 5);
});

test('harfler bitince liste baştan başlar', () => {
  let t = sanitizeTable({}, 'a');
  for (let i = 0; i < 40; i += 1) t = nextLetter(t, 0);
  assert.equal(t.round, 40);
  assert.ok(t.letter);
});

test('misafir masa sahibinin yerine geçemez, bozuk durum temizlenir', () => {
  const t = sanitizeTable({ phase: 'write', players: [{ id: 'a', name: 'Ev', kind: 'host' }, null, { id: 5 }] }, 'a');
  assert.equal(t.phase, 'lobby');
  assert.equal(t.players.length, 1);
  assert.equal(seat(t, { id: 'a', name: 'Sahte', kind: 'remote' }), t);
});
