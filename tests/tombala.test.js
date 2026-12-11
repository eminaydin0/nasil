import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateCard,
  generateCards,
  isValidCard,
  completedRows,
  cardStatusLabel,
  drawNumber,
  remainingNumbers,
  sanitizeDrawn,
  cardNumbers,
  columnRange,
  TOMBALA_MAX,
} from '../src/lib/tombala.js';

test('üretilen her kart kurala uyar (3×9, satırda 5, sütun aralıkları)', () => {
  for (let i = 0; i < 5000; i += 1) {
    const card = generateCard();
    assert.ok(isValidCard(card), JSON.stringify(card.rows));
  }
});

test('sütun aralıkları 1–9, 10–19 … 80–90', () => {
  assert.deepEqual(columnRange(0), [1, 9]);
  assert.deepEqual(columnRange(4), [40, 49]);
  assert.deepEqual(columnRange(8), [80, 90]);
});

test('toplu kartlar birbirinden farklı ve sınırlı', () => {
  const cards = generateCards(60);
  assert.equal(cards.length, 60);
  assert.equal(new Set(cards.map((c) => cardNumbers(c).join(','))).size, 60);
  assert.equal(generateCards(500).length, 60);
  assert.equal(generateCards(0).length, 1);
});

test('çinko ve tombala sayımı', () => {
  const card = generateCard();
  const [row1, row2] = card.rows.map((row) => row.filter((n) => n !== null));
  assert.equal(completedRows(card, []), 0);
  assert.equal(completedRows(card, row1), 1);
  assert.equal(cardStatusLabel(1), 'Birinci çinko!');
  assert.equal(completedRows(card, [...row1, ...row2]), 2);
  assert.equal(completedRows(card, cardNumbers(card)), 3);
  assert.equal(cardStatusLabel(3), 'Tombala!');
});

test('torba her sayıyı bir kez verir, sonra boşalır', () => {
  const drawn = [];
  for (let i = 0; i < TOMBALA_MAX; i += 1) {
    const n = drawNumber(drawn);
    assert.ok(!drawn.includes(n));
    drawn.push(n);
  }
  assert.equal(remainingNumbers(drawn).length, 0);
  assert.equal(drawNumber(drawn), null);
});

test('kayıttan gelen bozuk çekiliş listesi temizlenir', () => {
  assert.deepEqual(sanitizeDrawn([5, 5, 0, 91, 'x', 12.5, 90]), [5, 90]);
  assert.deepEqual(sanitizeDrawn(null), []);
});
