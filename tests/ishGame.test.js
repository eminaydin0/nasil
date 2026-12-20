import test from 'node:test';
import assert from 'node:assert/strict';
import { START_DELAY, callStop, closeRound, endGame, freshGame, gameHighlight, laughCount, nextLetter, startNext, roundScores, sanitizeTable, seat, setReady, startSoon, startsWith, submit, toggleLaugh, toggleReject } from '../src/lib/ishGame.js';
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

test('biri bitirince tur kapanmaz, kalan süre turun yarısına iner', () => {
  const t = table(); // 90 sn, endsAt = 1000 + 90000
  const a = callStop(submit(t, 'b', ['İpek', 'İzmir']), 'b', 11000); // 80 sn kalmışken
  assert.equal(a.phase, 'write');
  assert.equal(a.stopBy, 'b');
  assert.deepEqual(a.done, ['b']);
  assert.equal(a.endsAt, 11000 + 45000);
  // bitiren kâğıdını değiştiremez
  assert.deepEqual(submit(a, 'b', ['x', 'y']).answers.b, a.answers.b);
  // ikinci bitiren süreyi uzatmaz, az kaldıysa dokunmaz
  const b = callStop(a, 'c', 50000);
  assert.equal(b.endsAt, 56000);
  assert.equal(b.stopBy, 'b');
  // herkes bitirince tur kapanır
  assert.equal(callStop(b, 'a', 51000).phase, 'check');
});

test('kâğıt modunda ilk basış süreyi kısaltır, ikincisi turu kapatır', () => {
  const t = { ...table(), endsAt: 1000 + 90000 };
  const a = callStop(t, 'kagit', 2000);
  assert.equal(a.phase, 'write');
  assert.equal(a.endsAt, 47000);
  assert.equal(callStop(a, 'kagit', 3000).phase, 'check');
  const next = nextLetter(a, 5000);
  assert.equal(next.stopBy, null);
  assert.deepEqual(next.done, []);
});

test('tur arası: herkes hazır deyince 5 saniye sonra başlar', () => {
  let t = closeRound(submit(submit(submit(table(), 'a', ['İrem', '']), 'b', ['', '']), 'c', ['', '']));
  assert.equal(t.phase, 'score');
  const needed = ['a', 'b', 'c'];
  t = setReady(t, 'b', true, needed, 100);
  t = setReady(t, 'c', true, needed, 200);
  assert.equal(t.startsAt, 0);
  t = setReady(t, 'c', false, needed, 300); // vazgeçebilir
  assert.deepEqual(t.ready, ['b']);
  t = setReady(setReady(t, 'c', true, needed, 400), 'a', true, needed, 500);
  assert.equal(t.startsAt, 500 + START_DELAY);
  // sayım başladıktan sonra vazgeçmek işe yaramaz
  assert.equal(setReady(t, 'a', false, needed, 600).startsAt, 500 + START_DELAY);
  // bağlı olmayan beklenmez; masada olmayan sayılmaz
  const u = setReady(setReady(closeRound(table()), 'zz', true, ['a'], 10), 'a', true, ['a'], 20);
  assert.deepEqual(u.ready, ['a']);
  assert.equal(u.startsAt, 20 + START_DELAY);
  // yeni harf hazırları sıfırlar; masayı kuran beklemeden başlatabilir
  const next = nextLetter(t, 6000);
  assert.deepEqual(next.ready, []);
  assert.equal(next.startsAt, 0);
  assert.equal(startSoon(closeRound(table()), 1000).startsAt, 1000 + START_DELAY);
  assert.equal(sanitizeTable({ ...next, startsAt: 99 }, 'a').startsAt, 0);
});

test('ilk harften önce de herkes hazır demeli', () => {
  let t = seat(sanitizeTable({ categories: ['İsim'] }, 'a'), { id: 'b', name: 'Ece', kind: 'remote' });
  assert.equal(t.phase, 'lobby');
  t = setReady(t, 'a', true, ['a', 'b'], 100);
  assert.equal(t.startsAt, 0);
  t = setReady(t, 'b', true, ['a', 'b'], 200);
  assert.equal(t.startsAt, 200 + START_DELAY);
  assert.equal(sanitizeTable(t, 'a').startsAt, 200 + START_DELAY);
  const next = nextLetter(t, 6000);
  assert.equal(next.phase, 'write');
  assert.deepEqual(next.ready, []);
});

test('oyun bitince herkes hazır derse puanlar sıfırlanır, yeni oyunun ilk harfi gelir', () => {
  let t = endGame(closeRound(submit(table(), 'a', ['İrem', 'İzmir'])));
  assert.equal(t.phase, 'over');
  assert.equal(t.rounds.length, 1);
  for (const id of ['a', 'b', 'c']) t = setReady(t, id, true, ['a', 'b', 'c'], 100);
  assert.equal(t.startsAt, 100 + START_DELAY);
  const next = startNext(t, 6000);
  assert.equal(next.phase, 'write');
  assert.deepEqual(next.rounds, []);
  assert.deepEqual(next.used, [next.letter]);
  assert.equal(next.players.length, 3);
  // sayım varken oyunu bitirmek sayımı iptal eder
  const counting = startSoon(closeRound(table()), 0);
  assert.equal(endGame(counting).startsAt, 0);
  assert.equal(startNext(endGame(counting), 1).phase, 'over');
});

test('😂: başkasının dolu cevabına gülünür, kendi cevabına ve boşa gülünmez', () => {
  let t = submit(submit(table(), 'a', ['İrem', '']), 'b', ['İguana', 'İzmir']);
  t = { ...t, phase: 'check' };
  assert.equal(toggleLaugh(t, 'b', 'b', 0), t, 'kendi cevabı');
  assert.equal(toggleLaugh(t, 'b', 'a', 1), t, 'boş cevap');
  assert.equal(toggleLaugh(t, 'yabanci', 'b', 0), t, 'masada olmayan');
  t = toggleLaugh(toggleLaugh(t, 'a', 'b', 0, true), 'c', 'b', 0, true);
  assert.equal(laughCount(t, 'b', 0), 2);
  // Aynı mesaj iki kez gelirse sayı artmaz, vazgeçince düşer
  assert.equal(laughCount(toggleLaugh(t, 'a', 'b', 0, true), 'b', 0), 2);
  assert.equal(laughCount(toggleLaugh(t, 'a', 'b', 0, false), 'b', 0), 1);
  // Yazma aşamasında gülünmez
  const writing = { ...t, phase: 'write' };
  assert.equal(toggleLaugh(writing, 'a', 'b', 1), writing);
});

test('😂: turun cevabı skor tablosuna yazılır, gecenin cevabı en çok güleni seçer', () => {
  let t = { ...submit(submit(table(), 'a', ['İrem', 'İnek']), 'b', ['İguana', 'İzmir']), phase: 'check' };
  t = toggleLaugh(toggleLaugh(t, 'a', 'b', 0), 'c', 'b', 0);
  t = toggleLaugh(t, 'b', 'a', 1);
  t = closeRound(t);
  assert.deepEqual(t.rounds[0].funny, { who: 'Ece', cat: 'İsim', answer: 'İguana', n: 2 });
  assert.deepEqual(t.laughs, {});
  // Kimse gülmediyse turda funny olmaz
  const quiet = closeRound({ ...submit(nextLetter(t, 2000), 'a', ['Ali', 'Ankara']), phase: 'check' });
  assert.equal(quiet.rounds[1].funny, undefined);
  assert.equal(gameHighlight(quiet.rounds).answer, 'İguana');
  // Yeniden yüklenince korunur, yeni oyunda silinir
  assert.deepEqual(sanitizeTable(JSON.parse(JSON.stringify(quiet)), 'a').rounds[0].funny, quiet.rounds[0].funny);
  assert.equal(gameHighlight(freshGame(quiet).rounds), null);
});

test('😂: bozuk ya da masadan kalkan oyuncuya ait gülüşler temizlenir', () => {
  const t = sanitizeTable({ players: [{ id: 'a', kind: 'host' }, { id: 'b', kind: 'remote' }], laughs: { 'b:0': ['a', 'a', 'x'], 'x:1': ['a'], 'a:0': 'bozuk' } }, 'a');
  assert.deepEqual(t.laughs, { 'b:0': ['a'] });
});
