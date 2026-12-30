import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_GUIDES, allGuidePages, guideNav } from '../src/content/gameGuides.js';
import { getGuideRoutes, buildGuideSectionsHtml } from '../src/lib/gameGuideHtml.js';
import { DESC_MAX, DESC_MIN, TITLE_LIMIT, gameTitle } from '../src/lib/seoMeta.js';
import { buildStaticSitemap } from '../api/feeds.js';
import { supabase } from '../scripts/supabase-build.js';

const allSections = [
  ...Object.values(GAME_GUIDES).flatMap((g) => g.sections),
  ...allGuidePages().flatMap(({ page }) => page.sections),
];
const tables = allSections.flatMap((s) => s.blocks).filter((b) => b.table).map((b) => b.table);
const num = (text) => Number(String(text).replace('−', '-').replace('+', ''));
const findTable = (caption) => tables.find((t) => t.caption === caption);

test('alt sayfa başlık ve açıklamaları sınırda, benzersiz ve markalı', () => {
  const routes = getGuideRoutes();
  for (const r of routes) {
    assert.ok(r.title.length <= TITLE_LIMIT, `${r.path} ${r.title.length}`);
    assert.match(r.title, / \| Kuralı Ne$/);
    assert.ok(r.description.length >= DESC_MIN && r.description.length <= DESC_MAX, `${r.path} ${r.description.length}`);
    assert.equal((r.bodyHtml.match(/<h1>/g) || []).length, 1);
    assert.ok(r.bodyHtml.replace(/<[^>]+>/g, ' ').split(/\s+/).length > 200, `${r.path} kısa`);
  }
  assert.equal(new Set(routes.map((r) => r.title)).size, routes.length);
  assert.equal(new Set(routes.map((r) => r.description)).size, routes.length);
});

test('tablo satırları başlık sayısıyla eşleşir, blok türleri tanınır', () => {
  for (const t of tables) for (const row of t.rows) assert.equal(row.length, t.head.length, t.caption);
  for (const s of allSections) for (const b of s.blocks) assert.ok(buildGuideSectionsHtml([{ ...s, blocks: [b] }]).length > 30);
});

test('örnek hesaplar doğru', () => {
  const sum = (caption, col) => findTable(caption).rows.reduce((t, r) => t + num(r[col]), 0);
  const last = (caption) => findTable(caption).rows.at(-1);
  assert.equal(findTable('Tam 101 eden örnek el').rows.slice(0, -1).reduce((t, r) => t + num(r[2]), 0), 101);
  assert.equal(findTable('Bir destedeki puanlar').rows.slice(0, -1).reduce((t, r) => t + num(r[3]), 0), num(last('Bir destedeki puanlar')[3]));
  assert.equal(sum('7 ihalesinin yazımı', 1), 13);
  const king = findTable('King puan tablosu').rows;
  assert.equal(king.slice(0, -1).reduce((t, r) => t + num(r[3]), 0) * 2 + 650 * 8, 0);
  const mine = findTable('Başlangıç dizilişi (sizin sayımınızla)').rows.filter((r) => r[2] === 'Siz');
  assert.equal(mine.reduce((t, r) => t + num(r[3]), 0), 15);
  assert.equal(mine.reduce((t, r) => t + num(r[0]) * num(r[3]), 0), 167);
});

test('türler ana oyunun menüsünü gösterir', () => {
  assert.ok(guideNav('esli-batak').items.some((i) => i.to === '/oyun/batak/puanlama'));
  assert.equal(guideNav('batak').items[0].current, true);
  assert.equal(guideNav('batak', 'puanlama').items[1].current, true);
  assert.equal(guideNav('korebe'), null);
});

test('alt sayfalar sitemap içinde', () => {
  const xml = buildStaticSitemap({ games: [], posts: [] });
  for (const { path } of allGuidePages()) assert.ok(xml.includes(`<loc>https://kuraline.xyz${path}</loc>`), path);
});

test('rehberdeki oyun ve tür adresleri yayında; hiçbir oyun başlığı marka ifadesini tekrar etmez', async () => {
  const { data } = await supabase.from('games').select('slug, name, category, players');
  const slugs = new Set(data.map((g) => g.slug));
  for (const [slug, g] of Object.entries(GAME_GUIDES)) {
    assert.equal(data.find((x) => x.slug === slug)?.category, g.category, slug);
    for (const to of [...g.links.map((l) => l.to.split('/').pop()), ...g.variants]) assert.ok(slugs.has(to), to);
  }
  for (const g of data) assert.equal((gameTitle(g).match(/Kuralı Ne/g) || []).length, 1, gameTitle(g));
});
