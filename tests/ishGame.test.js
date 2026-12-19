import test from 'node:test';
import assert from 'node:assert/strict';
import { closeRound, nextLetter, roundScores, sanitizeTable, seat, startsWith, submit, toggleReject } from '../src/lib/ishGame.js';
import { playerTotal } from '../src/lib/isimSehirHayvan.js';

function table() {
  let t = sanitizeTable({ categories: ['İsim', 'Şehir'] }, 'a');
  t = seat(seat(t, { id: 'b', name: 'Ece', kind: 'remote' }), { id: 'c', name: 'Can', kind: 'remote' });
  return { ...nextLetter(t, 1000), letter: 'İ' };
}

test('aynı 5 + boşun payı, farklı 10 + boşun payı, boş ve yanlış harf 0', () => {
  let t = table();
  t = submit(t, 'a', ['İrem', 'İstanbul']);
  t = submit(t, 'b', ['  irem ', 'İzmir']);
  t = submit(t, 'c', ['Ali', '']);
  const s = roundScores(t);
  // İsim: İrem/irem aynı (5'er) + Can'ın yanlış cevabının 10'u ikiye bölünür → 10, 10
  // Şehir: İstanbul/İzmir farklı (10'ar) + Can'ın boşunun 10'u ikiye bölünür → 15, 15
  assert.deepEqual([s.a.points, s.b.points, s.c.points], [[10, 15], [10, 15], [0, 0]]);
});

test('reddedilen cevap puan almaz ve boş sayılır', () => {
  let t = submit(submit(table(), 'a', ['İrem', '']), 'b', ['İrem', '']);
  t = toggleReject(t, 'b', 0);
  // Tek doğru yazan Ali: 10 + reddedilenin 10'u + boşun 10'u
  assert.equal(roundScores(t).a.total, 30);
  assert.equal(roundScores(t).b.total, 0);
  // Geri alınınca ikisi aynı (5'er) + boşun 10'u bölünür
  assert.equal(roundScores(toggleReject(t, 'b', 0)).b.total, 10);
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
  // 1. tur: iki kategoride tek yazan a → 30 + 30; 2. tur kâğıt: 15
  assert.equal(playerTotal(t.rounds, 'a'), 75);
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

test('sohbet varsayılan açık, kapatılınca kapalı kalır', () => {
  assert.equal(sanitizeTable({}, 'a').chat, true);
  assert.equal(sanitizeTable({ chat: false }, 'a').chat, false);
  assert.equal(sanitizeTable({ chat: 'x' }, 'a').chat, true);
});
