/**
 * /oyunlar ve /haberler listelerinin, ana sayfadaki son haberlerin botlar için düz HTML'i (build prerender).
 * JS çalıştırmayan botlar oyun ve haber sayfalarına buradaki linklerden ulaşır.
 */
import { escapeHtml } from './newsServerHtml.js';
import { canonicalNewsSlug } from '../constants/newsSlugRedirects.js';
import { categoryPath } from '../utils/categorySlug.js';
import { gamePath } from '../utils/gameSlugAlias.js';

const OTHER_CATEGORY = 'Diğer Oyunlar';

function link(href, label) {
  return `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
}

/** Kategori başlıkları altında tüm oyunlar. games: { slug, name, category } */
export function buildGamesListHtml(games = []) {
  const byCategory = new Map();
  games.forEach((game) => {
    if (!game?.slug || !game?.name) return;
    const category = game.category || OTHER_CATEGORY;
    if (!byCategory.has(category)) byCategory.set(category, []);
    byCategory.get(category).push(game);
  });

  return [...byCategory.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'tr'))
    .map(([category, list]) => {
      const heading =
        category === OTHER_CATEGORY ? escapeHtml(category) : link(categoryPath(category), category);
      const items = [...list]
        .sort((a, b) => a.name.localeCompare(b.name, 'tr'))
        .map((game) => `<li>${link(gamePath(game.slug), game.name)}</li>`)
        .join('');
      return `<h2>${heading}</h2><ul>${items}</ul>`;
    })
    .join('\n');
}

/** En yeni haber üstte; gelecek tarihli haberler listeye girmez. posts: news_posts satırları */
export function buildNewsListHtml(posts = [], { now = Date.now(), limit = Infinity } = {}) {
  const time = (post) => new Date(post.published_at || post.created_at).getTime();
  const items = posts
    .filter((post) => post?.slug && post?.title && !(time(post) > now))
    .sort((a, b) => (time(b) || 0) - (time(a) || 0))
    .slice(0, limit)
    .map((post) => {
      const href = `/haberler/${encodeURIComponent(canonicalNewsSlug(post.slug))}`;
      const summary = String(post.excerpt || post.subtitle || '').trim();
      return `<li>${link(href, post.title)}${summary ? `<p>${escapeHtml(summary)}</p>` : ''}</li>`;
    })
    .join('');
  return items ? `<ul>${items}</ul>` : '';
}

/** Ana sayfa: son haberler, başlığı /haberler'e gider. */
export function buildHomeNewsHtml(posts = [], limit = 10) {
  const list = buildNewsListHtml(posts, { limit });
  return list ? `<h2>${link('/haberler', 'Son Haberler')}</h2>${list}` : '';
}
