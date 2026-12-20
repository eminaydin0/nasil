import test from 'node:test';
import assert from 'node:assert/strict';
import { ISH_ANSWERS } from '../src/data/ishAnswers.js';
import {
  ANSWER_CATEGORIES,
  ANSWER_LETTERS,
  HUB_TITLE,
  answerDescription,
  answerFaqs,
  answerIntro,
  answerPagePaths,
  answerSlug,
  answerTips,
  answerTitle,
  answersOf,
  hubDescription,
  hubFaqs,
  letterFromSlug,
} from '../src/lib/ishAnswers.js';
import { getIshAnswerRoutes } from '../src/lib/ishAnswersHtml.js';
import { DESC_MAX, DESC_MIN, TITLE_LIMIT } from '../src/lib/seoMeta.js';
import { startingLetter } from '../supabase/functions/_shared/wordRules.js';

test('cevap sayfaları: Ğ yok, adresler benzersiz, ASCII ve geri çözülür', () => {
  assert.ok(!ANSWER_LETTERS.includes('Ğ'));
  const slugs = ANSWER_LETTERS.map(answerSlug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const [i, slug] of slugs.entries()) {
    assert.match(slug, /^[a-z-]+$/);
    assert.equal(letterFromSlug(slug), ANSWER_LETTERS[i]);
  }
  assert.equal(letterFromSlug('ğ'), null);
  assert.equal(answerPagePaths().length, ANSWER_LETTERS.length + 1);
});

test('cevap sayfaları: başlık ≤60, açıklama 140-160 karakter', () => {
  const problems = [];
  for (const l of ANSWER_LETTERS) {
    const title = answerTitle(l);
    const desc = answerDescription(l, ISH_ANSWERS[l]);
    if (title.length > TITLE_LIMIT) problems.push(`${l} başlık ${title.length}`);
    if (desc.length < DESC_MIN || desc.length > DESC_MAX) problems.push(`${l} açıklama ${desc.length}: ${desc}`);
  }
  const hub = hubDescription(ISH_ANSWERS);
  if (HUB_TITLE.length > TITLE_LIMIT) problems.push(`ana başlık ${HUB_TITLE.length}`);
  if (hub.length < DESC_MIN || hub.length > DESC_MAX) problems.push(`ana açıklama ${hub.length}: ${hub}`);
  assert.deepEqual(problems, []);
});

test('cevap verisi: her kelime kendi harfiyle başlar, her harfte içerik var', () => {
  for (const l of ANSWER_LETTERS) {
    const groups = ISH_ANSWERS[l];
    let total = 0;
    for (const c of ANSWER_CATEGORIES) {
      for (const word of answersOf(groups, c.key)) assert.equal(startingLetter(word), l, `${c.key}: ${word}`);
      total += answersOf(groups, c.key).length;
    }
    assert.ok(total >= 30, `${l} yalnız ${total} cevap`);
  }
  // İller ayrı grupta ve eksiksiz
  const iller = ANSWER_LETTERS.flatMap((l) => ISH_ANSWERS[l].sehir?.il || []);
  assert.equal(iller.length, 81);
  assert.ok(ISH_ANSWERS.A.sehir.dunya.includes('Amsterdam'));
  assert.ok(ISH_ANSWERS.A.sehir.ilce.includes('Aksu'), 'Aksu (Antalya) yurt dışı sanılmamalı');
});

test('cevap sayfaları: metinler harfe özel ve dolu', () => {
  for (const l of ANSWER_LETTERS) {
    const g = ISH_ANSWERS[l];
    assert.ok(answerIntro(l, g).every((p) => p.includes(l)));
    const faqs = answerFaqs(l, g);
    assert.ok(faqs.length >= 3);
    assert.ok(faqs.every((f) => f.answer.length > 20 && !f.answer.includes('undefined')));
  }
  assert.ok(answerTips('C', ISH_ANSWERS.C, ISH_ANSWERS).some((t) => t.includes('Ç')));
  assert.ok(answerTips('J', ISH_ANSWERS.J, ISH_ANSWERS).some((t) => t.includes('kapalı')));
  assert.equal(hubFaqs(ISH_ANSWERS).length, 4);
});

test('cevap sayfaları: botlara giden HTML başlık, liste ve şema içerir', () => {
  const routes = getIshAnswerRoutes();
  assert.equal(routes.length, ANSWER_LETTERS.length + 1);
  const a = routes.find((r) => r.path.endsWith('/cevaplar/a'));
  assert.match(a.bodyHtml, /<h1>A harfiyle isim şehir hayvan cevapları<\/h1>/);
  assert.match(a.bodyHtml, /<h2>A ile başlayan hayvanlar \(\d+\)<\/h2>/);
  assert.match(a.bodyHtml, /<li>Ankara<\/li>/);
  assert.deepEqual(a.structuredData.map((s) => s['@type']), ['FAQPage', 'BreadcrumbList']);
  assert.ok(!routes.some((r) => /undefined|NaN/.test(r.bodyHtml + r.description)));
});
