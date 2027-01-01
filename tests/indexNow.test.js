import { allGuidePages } from '../src/content/gameGuides.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { INDEXNOW_KEY, ownUrls, submitToIndexNow } from '../server/indexNow.js';
import { buildNewsSitemap, buildSitemapIndex, buildStaticSitemap } from '../api/feeds.js';
import { buildGamesListHtml, buildHomeNewsHtml, buildNewsListHtml } from '../src/lib/listServerHtml.js';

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
    { now }
  );
  assert.ok(html.indexOf('/haberler/yeni') < html.indexOf('/haberler/gta-6-cikis-tarihi-belli-oldu'));
  assert.ok(html.includes('/haberler/gta-6-cikis-tarihi-belli-oldu'));
  assert.ok(!html.includes('gelecek'));
});

test('ana sayfada yalnız son 10 haber', () => {
  const posts = Array.from({ length: 12 }, (_, i) => ({
    slug: `h${i}`,
    title: `H${i}`,
    published_at: `2026-01-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
  }));
  const html = buildHomeNewsHtml(posts);
  assert.equal(html.match(/<li>/g).length, 10);
  assert.ok(html.includes('/haberler/h11') && !html.includes('/haberler/h1"'));
  assert.equal(buildHomeNewsHtml([]), '');
});

test('sitemap dizini haberde yayın tarihini yazar, veri yoksa tarihsiz ama tam kalır', () => {
  const xml = buildSitemapIndex({
    games: [{ slug: 'okey', name: 'Okey', updated_at: '2026-12-13T00:00:00Z' }],
    posts: [{ published_at: '2026-12-15T00:00:00Z', updated_at: '2026-12-17T00:00:00Z' }],
  });
  assert.match(xml, /sitemap-news\.xml<\/loc>\n {4}<lastmod>2026-12-15T/);
  assert.match(xml, /sitemap-games\.xml<\/loc>\n {4}<lastmod>2026-12-13T/);
  const empty = buildSitemapIndex();
  assert.equal(empty.match(/<loc>/g).length, 6);
  // statik ve araç sitemap'i veri olmadan da tarihli: elle yazılan tarihler
  assert.equal(empty.match(/<lastmod>/g).length, 2);
});

test('haber sitemap\'i görüntülenmeyle değişen updated_at yerine yayın tarihini yazar', () => {
  const xml = buildNewsSitemap([
    { slug: 'haber', title: 'Haber', published_at: '2026-12-15T00:00:00Z', updated_at: '2026-12-18T00:00:00Z' },
  ]);
  assert.match(xml, /<lastmod>2026-12-15T/);
  assert.doesNotMatch(xml, /2026-12-18/);
});

test('statik sitemap: liste sayfaları canlı tarihi alır, veri yoksa tarihsiz kalır', () => {
  const xml = buildStaticSitemap({
    games: [{ updated_at: '2026-12-23T00:00:00Z' }],
    posts: [{ published_at: '2026-12-15T00:00:00Z' }],
  });
  assert.match(xml, /kuraline\.xyz\/<\/loc>\n {4}<lastmod>2026-12-23T/);
  assert.match(xml, /\/oyunlar<\/loc>\n {4}<lastmod>2026-12-23T/);
  assert.match(xml, /\/haberler<\/loc>\n {4}<lastmod>2026-12-15T/);
  assert.match(xml, /\/gizlilik<\/loc>\n {4}<lastmod>2026-10-31T/);
  const empty = buildStaticSitemap();
  assert.equal(empty.match(/<loc>/g).length, 15 + allGuidePages().length);
  assert.doesNotMatch(empty, /kuraline\.xyz\/<\/loc>\n {4}<lastmod>/);
});
