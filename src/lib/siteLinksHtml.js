/**
 * Botlara giden statik HTML'in iç linkleri ve liste/kurumsal sayfa metinleri
 * (build: scripts/prerender-meta.js, canlı: api/prerender.js).
 *
 * Buradaki her blok çalışan sayfada da görünen bir bölümün düz HTML karşılığıdır:
 * içerik haritası, "Bunu beğendiyseniz", "İlgili haberler", araç kartları, alt bilgi.
 * Sayfada olmayan bir şey eklenmez. Modül saf kalmalı (ikon, React yok): API da kullanıyor.
 */
import { escapeHtml } from './newsServerHtml.js';
import { canonicalNewsSlug } from '../constants/newsSlugRedirects.js';
import { categoryPath } from '../utils/categorySlug.js';
import { gamePath } from '../utils/gameSlugAlias.js';
import { POPULAR_GUIDES } from '../constants/popularGuides.js';

const e = escapeHtml;
const a = (href, label) => `<a href="${e(href)}">${e(label)}</a>`;
const newsPath = (post) => `/haberler/${encodeURIComponent(canonicalNewsSlug(post.slug))}`;
const blurb = (game) => String(game.shortDescription || game.short_description || '').trim();

/** Footer.jsx'teki "Keşfet" ve yasal linklerle aynı; her statik sayfanın sonuna eklenir. */
export const FOOTER_LINKS = [
  ['/', 'Ana Sayfa'],
  ['/oyunlar', 'Oyunlar'],
  ['/haberler', 'Haberler'],
  ['/ucretsiz-oyunlar', 'Bedava Oyunlar'],
  ['/indirimler', 'İndirimler'],
  ['/araclar', 'Araçlar'],
  ['/hakkimizda', 'Hakkımızda'],
  ['/iletisim', 'İletişim'],
  ['/reklam-verin', 'Reklam Verin'],
  ['/kullanim-kosullari', 'Kullanım Koşulları'],
  ['/gizlilik', 'Gizlilik Politikası'],
  ['/cerez-politikasi', 'Çerez Politikası'],
];

export function buildSiteFooterHtml() {
  return `<footer><nav aria-label="Site">${FOOTER_LINKS.map(([href, label]) => a(href, label)).join(' · ')}</nav><nav aria-label="Popüler oyunlar">${POPULAR_GUIDES.map(({ to, label }) => a(to, label)).join(' · ')}</nav></footer>`;
}

/** items: [{ name, url }] — url'siz öğe (son öğe) düz yazı olur. */
export function buildBreadcrumbHtml(items = []) {
  const trail = [{ name: 'Ana Sayfa', url: '/' }, ...items]
    .filter((item) => item?.name)
    .map((item) => (item.url ? a(item.url, item.name) : e(item.name)))
    .join(' › ');
  return `<nav aria-label="Breadcrumb">${trail}</nav>`;
}

/**
 * Listede `current`tan sonra gelen `count` öğe (sona gelince baştan devam eder).
 * Herkes listenin başındaki aynı birkaç sayfaya link verirse gerisi linksiz kalır;
 * kayan pencereyle her sayfa yaklaşık `count` sayfadan link alır.
 */
export function neighbours(list, isCurrent, count) {
  const index = list.findIndex(isCurrent);
  const others = index === -1 ? list : [...list.slice(index + 1), ...list.slice(0, index)];
  return others.slice(0, count);
}

const byName = (x, y) => String(x.name).localeCompare(String(y.name), 'tr');

/**
 * Oyun sayfası: içerik haritası. games verilmezse yalnız Tüm Oyunlar › Kategori çıkar.
 */
export function buildGameBreadcrumbHtml(game) {
  return buildBreadcrumbHtml([
    { name: 'Tüm Oyunlar', url: '/oyunlar' },
    game.category ? { name: game.category, url: categoryPath(game.category) } : null,
    { name: game.name, url: null },
  ]);
}

/** Oyun sayfası: aynı kategoriden benzer oyunlar ve bu oyuna bağlı haberler. */
export function buildGameRelatedHtml(game, { games = [], posts = [], limit = 6 } = {}) {
  const parts = [];
  const sameCategory = games.filter((g) => g?.slug && g.name && g.category === game.category).sort(byName);
  let similar = neighbours(sameCategory, (g) => g.slug === game.slug, limit);
  if (similar.length < limit) {
    const rest = games.filter((g) => g?.slug && g.name && g.category !== game.category).sort(byName);
    similar = [...similar, ...neighbours(rest, () => false, limit - similar.length)];
  }
  if (similar.length) {
    parts.push(
      `<h2>Bunu beğendiyseniz</h2><ul>${similar
        .map((g) => `<li>${a(gamePath(g.slug), `${g.name} nasıl oynanır?`)}${blurb(g) ? ` ${e(blurb(g))}` : ''}</li>`)
        .join('')}</ul>`
    );
  }

  const news = posts.filter((post) => post?.slug && post.title && game.id != null && post.related_game_id === game.id).slice(0, 5);
  if (news.length) {
    parts.push(`<h2>${e(game.name)} haberleri</h2><ul>${news.map((post) => `<li>${a(newsPath(post), post.title)}</li>`).join('')}</ul>`);
  }
  return parts.join('');
}

/**
 * Kategori sayfası: açıklama, oyunlar (kısa açıklama ve kişi sayısıyla), diğer kategoriler.
 * categories: tüm kategori adları.
 */
export function buildCategoryHtml(category, games = [], { heading, description = '', categories = [] } = {}) {
  const list = games.filter((g) => g?.slug && g.name).sort(byName);
  const parts = [
    buildBreadcrumbHtml([
      { name: 'Tüm Oyunlar', url: '/oyunlar' },
      { name: category, url: null },
    ]),
    `<h1>${e(heading || `${category} Oyunları`)}</h1>`,
    description ? `<p>${e(description)}</p>` : '',
    list.length ? `<h2>${e(category)} kategorisindeki ${list.length} oyun</h2>` : '<p>Bu kategoride henüz oyun eklenmemiş.</p>',
    list.length
      ? `<ul>${list
          .map((g) => {
            const players = String(g.players || '').trim();
            const text = [blurb(g), players ? `${players}.` : ''].filter(Boolean).join(' ');
            return `<li>${a(gamePath(g.slug), g.name)}${text ? ` ${e(text)}` : ''}</li>`;
          })
          .join('')}</ul>`
      : '',
  ];
  const others = categories.filter((name) => name && name !== category);
  if (others.length) {
    parts.push(`<h2>Diğer kategoriler</h2><ul>${others.map((name) => `<li>${a(categoryPath(name), name)}</li>`).join('')}</ul>`);
  }
  return parts.filter(Boolean).join('');
}

/** Haber sayfası: ilgili oyun rehberi ve diğer haberler (yayın sırasına göre komşular). */
export function buildNewsRelatedHtml(post, posts = [], limit = 6) {
  const parts = [];
  const game = post.related_game || post.relatedGame;
  if (game?.slug && game.name) {
    parts.push(
      `<h2>İlgili oyun rehberi</h2><p>${a(gamePath(game.slug), `${game.name} nasıl oynanır?`)}${blurb(game) ? ` ${e(blurb(game))}` : ''}</p>`
    );
  }
  const time = (item) => new Date(item.published_at || item.created_at).getTime() || 0;
  const published = posts.filter((item) => item?.slug && item.title).sort((x, y) => time(y) - time(x));
  const more = neighbours(published, (item) => item.slug === post.slug, limit).filter((item) => item.slug !== post.slug);
  if (more.length) {
    parts.push(`<h2>İlgili haberler</h2><ul>${more.map((item) => `<li>${a(newsPath(item), item.title)}</li>`).join('')}</ul>`);
  }
  return parts.join('');
}

/**
 * /araclar: ToolsPage ile aynı gruplar, kartlar ve SSS.
 * groups: [{ label, items: [{ title, description, link }] }]
 */
export function buildToolsHubHtml(groups = [], faqs = []) {
  const parts = groups.map(
    (group) =>
      `<h2>${e(group.label)}</h2><ul>${group.items
        .map((tool) => `<li>${a(tool.link, tool.title)}${tool.description ? ` ${e(tool.description)}` : ''}</li>`)
        .join('')}</ul>`
  );
  if (faqs.length) {
    parts.push('<h2>Sık sorulan sorular</h2>', ...faqs.map((f) => `<h3>${e(f.question)}</h3><p>${e(f.answer)}</p>`));
  }
  parts.push(`<p>${a('/oyunlar', 'Oyun kurallarına bak')}</p>`);
  return parts.join('');
}

/** Araç sayfası: üst menüdeki araç listesinin düz hali (bu araç hariç). */
export function buildOtherToolsHtml(tools = [], currentPath = '') {
  const others = tools.filter((tool) => tool?.link && tool.link !== currentPath);
  if (!others.length) return '';
  return `<h2>${a('/araclar', 'Diğer araçlar')}</h2><ul>${others.map((tool) => `<li>${a(tool.link, tool.title)}</li>`).join('')}</ul>`;
}

/** Ana sayfa: kategoriler ve araçlar (menüdeki linklerin düz hali). */
export function buildHomeSectionsHtml({ categories = [], tools = [] } = {}) {
  const parts = [];
  if (categories.length) {
    parts.push(`<h2>${a('/oyunlar', 'Oyun kategorileri')}</h2><ul>${categories.map((name) => `<li>${a(categoryPath(name), name)}</li>`).join('')}</ul>`);
  }
  if (tools.length) {
    parts.push(`<h2>${a('/araclar', 'Oyun araçları')}</h2><ul>${tools.map((tool) => `<li>${a(tool.link, tool.title)}</li>`).join('')}</ul>`);
  }
  return parts.join('');
}
