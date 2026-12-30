/**
 * Haber akışları — her istekte veritabanından üretilir (deploy beklemeden güncel).
 *   /sitemap.xml              → sitemap dizini; haber ve oyun tarihleri canlı (kind=sitemap-index)
 *   /sitemap-news.xml         → tüm yayındaki haberler (kind=news-sitemap)
 *   /sitemap-google-news.xml  → son 48 saatin haberleri, Google News formatı (kind=google-news)
 *   /rss.xml                  → son 30 haber, tam metin (kind=rss)
 *   /sitemap-static.xml       → sabit sayfalar; ana sayfa ve liste sayfalarının tarihi canlı (kind=static-sitemap)
 *   /sitemap-games.xml        → yayındaki tüm oyunlar (kind=games-sitemap); admin'den eklenen
 *                               oyun deploy beklemeden sitemap'e girer
 */
import { createClient } from '@supabase/supabase-js';
import { canonicalNewsSlug } from '../src/constants/newsSlugRedirects.js';
import { markdownToHtml } from '../src/lib/newsServerHtml.js';
import {
  generateComparisonPairs,
  isPublishableGame,
  staticSitemapEntries,
  buildSitemapLoc,
  TOOL_SITEMAP_LASTMOD,
} from '../src/constants/sitemapRoutes.js';
import { allGuidePages } from '../src/content/gameGuides.js';
import { isIndexableComparison } from '../src/constants/comparisonFamilies.js';
import { absoluteCover, isOwnImage } from '../src/lib/coverImage.js';
import { gameDescription, gameTitle } from '../src/lib/seoMeta.js';

const SITE_URL = 'https://kuraline.xyz';
const SITE_NAME = 'Kuralı Ne?';
const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || 'https://yjnipjcevnxrzlgfmeci.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlqbmlwamNldm54cnpsZ2ZtZWNpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY5NDMyMjUsImV4cCI6MjA4MjUxOTIyNX0.tuUrVzxDlZssFm3pwhB-fSsiL8DQUErHmGeqngvQohc';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const GOOGLE_NEWS_WINDOW_MS = 48 * 60 * 60 * 1000;
const KINDS = new Set(['news-sitemap', 'google-news', 'rss', 'games-sitemap', 'sitemap-index', 'static-sitemap']);

export function escapeXml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // XML 1.0'da geçersiz kontrol karakterleri
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}

function cdata(text) {
  return `<![CDATA[${String(text ?? '').replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
}

function iso(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

/**
 * Görsel sitemap'ine yalnız kendi barındırdığımız görseller girer. Başka sitedeki görseli
 * bildirmek bize bir şey kazandırmaz; adres kırılınca da Search Console hatası olur.
 */
function ownImage(url) {
  const value = absolute(url);
  return isOwnImage(value) ? value : '';
}

function absolute(url) {
  const value = String(url || '').trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  return value.startsWith('/') ? `${SITE_URL}${value}` : '';
}

function postUrl(post) {
  return `${SITE_URL}/haberler/${encodeURIComponent(canonicalNewsSlug(post.slug))}`;
}

function publishedAt(post) {
  return post.published_at || post.created_at;
}

/**
 * lastmod = yayın tarihi. news_posts.updated_at görüntülenme sayacı artınca da değiştiği için
 * "içerik değişti" sinyali olarak kullanılamaz; yanlış lastmod Google'ın tarihe güvenini bitirir.
 */
export function buildNewsSitemap(posts) {
  const urls = posts
    .map((post) => {
      const lastmod = iso(publishedAt(post));
      const image = ownImage(post.cover_image);
      return [
        '  <url>',
        `    <loc>${escapeXml(postUrl(post))}</loc>`,
        lastmod ? `    <lastmod>${lastmod}</lastmod>` : '',
        image
          ? `    <image:image>\n      <image:loc>${escapeXml(image)}</image:loc>\n      <image:title>${escapeXml(post.title)}</image:title>\n    </image:image>`
          : '',
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls}
</urlset>`;
}

export function buildGoogleNewsSitemap(posts, now = Date.now()) {
  const recent = posts.filter((post) => {
    const t = new Date(publishedAt(post)).getTime();
    return !Number.isNaN(t) && t <= now && now - t <= GOOGLE_NEWS_WINDOW_MS;
  });

  const urls = recent
    .slice(0, 1000)
    .map(
      (post) => `  <url>
    <loc>${escapeXml(postUrl(post))}</loc>
    <news:news>
      <news:publication>
        <news:name>${escapeXml(SITE_NAME)}</news:name>
        <news:language>tr</news:language>
      </news:publication>
      <news:publication_date>${iso(publishedAt(post))}</news:publication_date>
      <news:title>${escapeXml(post.title)}</news:title>
    </news:news>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls}
</urlset>`;
}

export function buildRss(posts) {
  const items = posts
    .slice(0, 30)
    .map((post) => {
      const link = postUrl(post);
      const image = absolute(post.cover_image);
      const categories = [post.category, ...(Array.isArray(post.tags) ? post.tags : [])]
        .filter(Boolean)
        .map((c) => `      <category>${escapeXml(c)}</category>`)
        .join('\n');
      const body = `${image ? `<p><img src="${escapeXml(image)}" alt="${escapeXml(post.title)}" /></p>` : ''}${markdownToHtml(post.content)}`;
      return [
        '    <item>',
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${new Date(publishedAt(post)).toUTCString()}</pubDate>`,
        `      <dc:creator>${escapeXml(post.author || SITE_NAME)}</dc:creator>`,
        categories,
        `      <description>${escapeXml(post.excerpt || post.subtitle || '')}</description>`,
        `      <content:encoded>${cdata(body)}</content:encoded>`,
        image ? `      <media:content url="${escapeXml(image)}" medium="image" />` : '',
        '    </item>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  const lastBuild = posts[0] ? new Date(publishedAt(posts[0])).toUTCString() : new Date(0).toUTCString();

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
     xmlns:atom="http://www.w3.org/2005/Atom"
     xmlns:content="http://purl.org/rss/1.0/modules/content/"
     xmlns:dc="http://purl.org/dc/elements/1.1/"
     xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${escapeXml(SITE_NAME)} — Oyun Haberleri</title>
    <link>${SITE_URL}/haberler</link>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
    <description>Oyun çıkış tarihleri, güncellemeler, indirimler ve oyun dünyasından son haberler.</description>
    <language>tr</language>
    <lastBuildDate>${lastBuild}</lastBuildDate>
    <image>
      <url>${SITE_URL}/logo.png</url>
      <title>${escapeXml(SITE_NAME)} — Oyun Haberleri</title>
      <link>${SITE_URL}/haberler</link>
    </image>
${items}
  </channel>
</rss>`;
}

/** Oyun sitemap'i: her oyun için adres, gerçek güncelleme tarihi ve kapak görseli. */
export function buildGamesSitemap(games) {
  const urls = games
    .map((game) => {
      const lastmod = iso(game.updated_at || game.created_at);
      const image = ownImage(absoluteCover(game));
      return [
        '  <url>',
        `    <loc>${escapeXml(`${SITE_URL}/oyun/${encodeURIComponent(game.slug)}`)}</loc>`,
        lastmod ? `    <lastmod>${lastmod}</lastmod>` : '',
        image
          ? `    <image:image>\n      <image:loc>${escapeXml(image)}</image:loc>\n      <image:title>${escapeXml(gameTitle(game))}</image:title>\n      <image:caption>${escapeXml(gameDescription(game))}</image:caption>\n    </image:image>`
          : '',
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls}
</urlset>`;
}

function latest(values) {
  const times = values.map((value) => new Date(value).getTime()).filter((time) => !Number.isNaN(time));
  return times.length ? new Date(Math.max(...times)).toISOString() : '';
}

const gamesLastmodOf = (games) => latest((games || []).map((game) => game.updated_at || game.created_at));
const newsLastmodOf = (posts) => latest((posts || []).map(publishedAt));

/** Oyunların alt sayfaları (/oyun/batak/puanlama ...) sabit sayfa sitemap'inde durur. */
const guideEntries = () => allGuidePages().map(({ path, updated }) => ({ loc: buildSitemapLoc(path), lastmod: iso(updated) }));

/** Sabit sayfalar. Ana sayfa, /oyunlar ve /haberler tarihi son oyun/haberden gelir; veri yoksa tarihsiz. */
export function buildStaticSitemap({ games = null, posts = null } = {}) {
  const urls = [...staticSitemapEntries({ gamesLastmod: gamesLastmodOf(games), newsLastmod: newsLastmodOf(posts) }), ...guideEntries()]
    .map(({ loc, lastmod }) =>
      ['  <url>', `    <loc>${escapeXml(loc)}</loc>`, lastmod ? `    <lastmod>${lastmod}</lastmod>` : '', '  </url>']
        .filter(Boolean)
        .join('\n')
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;
}

/**
 * Sitemap dizini. Haberde yayın tarihi kullanılır: news_posts.updated_at her görüntülenmede
 * de değiştiği için "yeni haber var" sinyali olarak güvenilmez.
 * Veri alınamazsa (null) ilgili satır lastmod'suz yazılır; dizin yine de tam kalır.
 */
export function buildSitemapIndex({ games = null, posts = null } = {}) {
  const gamesLastmod = gamesLastmodOf(games);
  const newsLastmod = newsLastmodOf(posts);
  const staticLastmod = latest([...staticSitemapEntries({ gamesLastmod, newsLastmod }), ...guideEntries()].map((entry) => entry.lastmod));
  const hasComparisons = generateComparisonPairs(games || []).some(({ gameA, gameB }) =>
    isIndexableComparison(gameA, gameB)
  );
  const files = [
    ['sitemap-static.xml', staticLastmod],
    ['sitemap-tools.xml', iso(TOOL_SITEMAP_LASTMOD)],
    ['sitemap-games.xml', gamesLastmod],
    ['sitemap-news.xml', newsLastmod],
    ['sitemap-google-news.xml', newsLastmod],
    ['sitemap-categories.xml', gamesLastmod],
    ...(hasComparisons ? [['sitemap-comparisons.xml', gamesLastmod]] : []),
  ];
  const body = files
    .map(([file, lastmod]) =>
      [
        '  <sitemap>',
        `    <loc>${SITE_URL}/${file}</loc>`,
        lastmod ? `    <lastmod>${lastmod}</lastmod>` : '',
        '  </sitemap>',
      ]
        .filter(Boolean)
        .join('\n')
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</sitemapindex>`;
}

async function fetchPublishableGames() {
  const { data, error } = await supabase
    .from('games')
    .select('slug, name, image, category, players, difficulty, play_time_minutes, short_description, description, updated_at, created_at')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data || []).filter(isPublishableGame);
}

async function fetchPublishedNews(kind) {
  const fields =
    kind === 'rss'
      ? 'slug, title, subtitle, excerpt, content, cover_image, category, tags, author, published_at, created_at, updated_at'
      : 'slug, title, cover_image, published_at, created_at, updated_at';
  const { data, error } = await supabase
    .from('news_posts')
    .select(fields)
    .eq('is_published', true)
    .order('published_at', { ascending: false, nullsFirst: false })
    .limit(kind === 'rss' ? 30 : 5000);
  if (error) throw error;
  // Gelecek tarihli (zamanlanmış) haberleri akışa koyma
  const now = Date.now();
  return (data || []).filter((post) => {
    const t = new Date(publishedAt(post)).getTime();
    return post.slug && post.title && (Number.isNaN(t) || t <= now);
  });
}

export default async function handler(req, res) {
  const kind = String(req.query?.kind || '').toLowerCase();
  if (!KINDS.has(kind)) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.end('kind=news-sitemap|google-news|rss|games-sitemap|sitemap-index gerekli');
  }

  try {
    let body;
    if (kind === 'sitemap-index' || kind === 'static-sitemap') {
      const [games, posts] = await Promise.allSettled([fetchPublishableGames(), fetchPublishedNews(kind)]);
      [games, posts].filter((r) => r.reason).forEach((r) => console.error(`[api/feeds] ${kind}`, r.reason));
      const data = { games: games.value, posts: posts.value };
      body = kind === 'sitemap-index' ? buildSitemapIndex(data) : buildStaticSitemap(data);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
      return res.end(body);
    }

    if (kind === 'games-sitemap') {
      body = buildGamesSitemap(await fetchPublishableGames());
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
      return res.end(body);
    }

    const posts = await fetchPublishedNews(kind);
    if (kind === 'rss') body = buildRss(posts);
    else if (kind === 'google-news') body = buildGoogleNewsSitemap(posts);
    else body = buildNewsSitemap(posts);

    res.statusCode = 200;
    res.setHeader(
      'Content-Type',
      kind === 'rss' ? 'application/rss+xml; charset=utf-8' : 'application/xml; charset=utf-8'
    );
    // CDN'de 5 dk taze, sonra arka planda yenilenir: yeni haber en geç ~5 dk'da görünür
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return res.end(body);
  } catch (err) {
    console.error('[api/feeds]', err);
    res.statusCode = 503;
    res.setHeader('Retry-After', '120');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.end('Akış şu an üretilemedi');
  }
}
