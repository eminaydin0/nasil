import test from 'node:test';
import assert from 'node:assert/strict';
import { SESSIZ_SINEMA_KARTLARI } from '../src/data/sessizSinemaKartlari.js';
import {
  wordCount,
  pickCard,
  cardKey,
  poolSize,
  sanitizeState,
  SS_DEFAULT_CATEGORIES,
} from '../src/lib/sessizSinema.js';

test('kart havuzunda tekrar ve boş ad yok', () => {
  const seen = new Map();
  for (const [category, titles] of Object.entries(SESSIZ_SINEMA_KARTLARI)) {
    assert.ok(titles.length >= 20, `${category} az kart`);
    for (const title of titles) {
      assert.ok(title.trim() === title && title.length > 0, `${category}: "${title}"`);
      const key = title.toLocaleLowerCase('tr-TR');
      assert.ok(!seen.has(key), `"${title}" hem ${seen.get(key)} hem ${category}`);
      seen.set(key, category);
    }
  }
});

test('kelime sayısı', () => {
  assert.equal(wordCount('Babam ve Oğlum'), 3);
  assert.equal(wordCount('G.O.R.A.'), 1);
  assert.equal(wordCount("Fatmagül'ün Suçu Ne?"), 3);
});

test('çekilen kart tekrar gelmez, havuz bitince exhausted', () => {
  const categories = ['Çizgi Film'];
  const used = [];
  const total = poolSize(categories);
  for (let i = 0; i < total; i += 1) {
    const { card } = pickCard({ categories, used });
    assert.ok(card && !used.includes(cardKey(card)));
    assert.ok(card.words >= 1);
    used.push(cardKey(card));
  }
  assert.deepEqual(pickCard({ categories, used }), { card: null, exhausted: true });
});

test('bozuk kayıt varsayılana döner', () => {
  const state = sanitizeState({ categories: ['Yok'], teams: [{ name: 'Tek' }], turn: 9, duration: 5 });
  assert.deepEqual(state.categories, SS_DEFAULT_CATEGORIES);
  assert.equal(state.teams.length, 2);
  assert.equal(state.turn, 1);
  assert.equal(state.duration, 90);
});
