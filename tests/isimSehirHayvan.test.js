import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALPHABET,
  availableLetters,
  drawLetter,
  addCategory,
  playerTotal,
  leaders,
  sanitizeState,
  DEFAULT_CATEGORIES,
  MAX_CATEGORIES,
} from '../src/lib/isimSehirHayvan.js';

test('Türk alfabesi 29 harf, varsayılan olarak Ğ ve J çıkmaz', () => {
  assert.equal(ALPHABET.length, 29);
  const letters = availableLetters();
  assert.equal(letters.length, 27);
  assert.ok(!letters.includes('Ğ') && !letters.includes('J'));
});

test('tekrarsız çekilişte her harf bir kez çıkar, sonra null', () => {
  const used = [];
  for (let i = 0; i < 27; i += 1) {
    const letter = drawLetter({ used });
    assert.ok(letter && !used.includes(letter));
    used.push(letter);
  }
  assert.equal(drawLetter({ used }), null);
  assert.ok(drawLetter({ used, noRepeat: false }));
});

test('kategori ekleme: boş, tekrar ve sınır engellenir', () => {
  assert.deepEqual(addCategory(['İsim'], '  '), ['İsim']);
  assert.deepEqual(addCategory(['İsim'], 'isim'), ['İsim']);
  assert.deepEqual(addCategory(['İsim'], ' Meslek '), ['İsim', 'Meslek']);
  const full = Array.from({ length: MAX_CATEGORIES }, (_, i) => `K${i}`);
  assert.equal(addCategory(full, 'Yeni').length, MAX_CATEGORIES);
});

test('puan toplamı ve lider', () => {
  const players = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }];
  const rounds = [
    { letter: 'A', scores: { a: 30, b: 25 } },
    { letter: 'K', scores: { a: '15', b: 20 } },
  ];
  assert.equal(playerTotal(rounds, 'a'), 45);
  assert.equal(playerTotal(rounds, 'b'), 45);
  assert.deepEqual(leaders(rounds, players), ['a', 'b']);
  assert.deepEqual(leaders([], players), []);
});

test('bozuk kayıt varsayılana döner', () => {
  const state = sanitizeState({ categories: 'x', rounds: [{ letter: 'Q' }, { letter: 'A' }], duration: 7 });
  assert.deepEqual(state.categories, DEFAULT_CATEGORIES);
  assert.equal(state.rounds.length, 1);
  assert.equal(state.duration, 90);
  assert.equal(state.players.length, 3);
  assert.deepEqual(sanitizeState(null).excluded, ['Ğ', 'J']);
});
