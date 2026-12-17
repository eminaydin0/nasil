import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { INDEXNOW_KEY, ownUrls, submitToIndexNow } from '../server/indexNow.js';
import { buildGamesListHtml, buildNewsListHtml } from '../src/lib/listServerHtml.js';

test('anahtar dosyası public altında ve içeriği anahtarla aynı', () => {
  const file = new URL(`../public/${INDEXNOW_KEY}.txt`, import.meta.url);
  assert.equal(fs.readFileSync(file, 'utf8').trim(), INDEXNOW_KEY);
});

test('yalnız kendi alan adımız, tekrarsız gönderilir', () => {
  assert.deepEqual(
    ownUrls([
      'https://kuraline.xyz/oyun/okey',
      'https://kuraline.xyz/oyun/okey',
      'https://kuraline.xyz.evil.com/a',
      'http://kuraline.xyz/a',
      'bozuk',
    ]),
    ['https://kuraline.xyz/oyun/okey']
  );
});

test('bir motor hata verse de diğerinin sonucu döner', async () => {
  const results = await submitToIndexNow(['https://kuraline.xyz/'], async (endpoint, options) => {
    assert.deepEqual(JSON.parse(options.body).urlList, ['https://kuraline.xyz/']);
    if (endpoint.includes('yandex')) throw new Error('zaman aşımı');
    return { ok: true, status: 202 };
  });
  assert.deepEqual(results.map((r) => r.ok), [false, true]);
});

test('oyun listesi kategori ve oyun linklerini kaçışlayarak yazar', () => {
  const html = buildGamesListHtml([
    { slug: 'okey', name: 'Okey', category: 'Taş Oyunları' },
    { slug: 'x', name: '<b>X</b>', category: null },
  ]);
  assert.match(html, /<a href="\/kategori\/tas-oyunlari">Taş Oyunları<\/a>/);
  assert.match(html, /<a href="\/oyun\/okey">Okey<\/a>/);
  assert.doesNotMatch(html, /<b>X/);
});

test('haber listesi yeniden eskiye; gelecek tarihli haber girmez, eski slug kanonik olur', () => {
  const now = Date.parse('2026-12-17T12:00:00Z');
  const html = buildNewsListHtml(
    [
      { slug: 'gta-6cikistarihi-bellioldu', title: 'Eski', published_at: '2026-01-01T00:00:00Z' },
      { slug: 'yeni', title: 'Yeni', published_at: '2026-12-17T00:00:00Z' },
      { slug: 'gelecek', title: 'Gelecek', published_at: '2026-12-20T00:00:00Z' },
    ],
    now
  );
  assert.ok(html.indexOf('/haberler/yeni') < html.indexOf('/haberler/gta-6-cikis-tarihi-belli-oldu'));
  assert.ok(html.includes('/haberler/gta-6-cikis-tarihi-belli-oldu'));
  assert.ok(!html.includes('gelecek'));
});
