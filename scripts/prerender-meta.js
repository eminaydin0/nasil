/**
 * Build sonrası tüm public sayfalar için route-bazlı HTML meta enjekte eder.
 * Statik sayfalar + Supabase'den oyun, haber, kategori, karşılaştırma rotaları.
 */
import { getToolsForGame } from '../src/constants/gameTools.js';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import {
  DEFAULT_META,
  generateTitle,
  getCanonicalUrl,
  getOgImageUrl,
  SITE_CONFIG,
} from '../src/constants/seo.js';
import {
  getStaticPrerenderRoutes,
  isPublishableGame,
  generateComparisonPairs,
} from '../src/constants/sitemapRoutes.js';
import {
  buildGameSeoMeta,
  buildNewsSeoMeta,
  buildCategorySeoMeta,
  buildComparisonSeoMeta,
  buildGameStructuredData,
  buildGameFaqs,
  buildNewsStructuredData,
} from '../src/lib/seoEngine.js';
import { isIndexableComparison } from '../src/constants/comparisonFamilies.js';
import { gameQuickAnswer, gameRuleQuestion, headingFromTitle, stripHomeOnlySchemas } from '../src/lib/seoMeta.js';
import { buildNewsArticleHtml, jsonLdScript } from '../src/lib/newsServerHtml.js';
import { buildToolJsonLd, buildToolLandingHtml } from '../src/lib/toolServerHtml.js';
import { getIshAnswerRoutes } from '../src/lib/ishAnswersHtml.js';
import { buildGamesListHtml, buildHomeNewsHtml, buildNewsListHtml } from '../src/lib/listServerHtml.js';
import {
  buildCategoryHtml,
  buildGameBreadcrumbHtml,
  buildGameRelatedHtml,
  buildHomeSectionsHtml,
  buildNewsRelatedHtml,
  buildOtherToolsHtml,
  buildSiteFooterHtml,
  buildToolsHubHtml,
} from '../src/lib/siteLinksHtml.js';
import { buildGuideNavHtml, buildGuideSectionsHtml, getGuideRoutes } from '../src/lib/gameGuideHtml.js';
import { getGuide } from '../src/content/gameGuides.js';
import { buildStaticPageHtml } from '../src/lib/staticPageHtml.js';
import { SITE_TOOLS, groupToolsByCategory } from '../src/constants/tools.js';
import { TOOLS_HUB_FAQS } from '../src/constants/toolLandingCopy.js';
import { CATEGORY_SEO } from '../src/constants/seo.js';
import { absoluteCover, generatedCoverPath, generatedNewsCoverPath, isOwnImage } from '../src/lib/coverImage.js';
import { GAME_PAGE_SELECT, NEWS_PAGE_SELECT, injectPageData } from '../src/lib/pageData.js';
import { canonicalNewsSlug } from '../src/constants/newsSlugRedirects.js';
import { supabase, USING_FALLBACK_CREDENTIALS } from './supabase-build.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '..', 'dist');
const indexPath = path.join(distDir, 'index.html');

if (USING_FALLBACK_CREDENTIALS) {
  console.warn(
    '⚠️  VITE_SUPABASE_* env bulunamadı — prerender gömülü public anon key ile devam ediyor.'
  );
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Ana sayfa carousel'inin ilk görseli: build anında HTML'e ön yükleme olarak yazılır,
 * slaytlar da sayfaya gömülür. İlk ziyarette görsel JS + Supabase sorgusunu beklemez (LCP).
 * Slaytlar sonradan değişirse istemci yine taze sorguyla günceller.
 */
async function fetchHeroHead() {
  try {
    const { data, error } = await supabase
      .from('carousel_slides')
      .select('id, title, description, image_url, badge, button_text, button_link, order_index')
      .eq('is_active', true)
      .order('order_index', { ascending: true });
    if (error || !data?.length) return '';
    const json = JSON.stringify(data).replace(/</g, '\\u003c');
    let first = data[0].image_url || '';
    if (first.includes('carousel/lcp-hero-0.webp')) first = '/lcp-hero-0.webp';
    const preload = first
      ? `<link rel="preload" as="image" href="${escapeHtml(first)}" fetchpriority="high" />\n    `
      : '';
    return `${preload}<script>window.__HERO_SLIDES__=${json}</script>\n    `;
  } catch (err) {
    console.warn('⚠️  carousel slaytları alınamadı, ön yükleme atlandı:', err?.message || err);
    return '';
  }
}

function injectHeroHead(html, heroHead) {
  if (!heroHead) return html;
  const marker = '<script data-hero-preload>';
  if (html.includes(marker)) return html.replace(marker, `${heroHead}${marker}`);
  return html.replace('</head>', `    ${heroHead}</head>`);
}

function buildJsonLdBlock(structuredData) {
  const list = Array.isArray(structuredData)
    ? structuredData.filter(Boolean)
    : structuredData
      ? [structuredData]
      : [];
  if (list.length === 0) return '';
  return list.map((schema) => jsonLdScript(schema)).join('\n    ');
}

function injectMeta(
  html,
  {
    path: routePath,
    title,
    description,
    keywords,
    image,
    imageAlt,
    type = 'website',
    publishedTime,
    modifiedTime,
    structuredData,
    bodyHtml,
  }
) {
  const fullTitle = generateTitle(title, true);
  const metaDescription = description || DEFAULT_META.description;
  const canonical = getCanonicalUrl(routePath === '/' ? '' : routePath);
  const metaKeywords = keywords || DEFAULT_META.keywords;
  const ogImage = getOgImageUrl(image);
  const ogImageAlt = imageAlt || fullTitle;

  let out = routePath === '/' ? html : stripHomeOnlySchemas(html);

  const replacements = [
    [/<title>[^<]*<\/title>/, `<title>${escapeHtml(fullTitle)}</title>`],
    [
      /<meta name="title" content="[^"]*" \/>/,
      `<meta name="title" content="${escapeHtml(fullTitle)}" />`,
    ],
    [
      /<meta name="description" content="[^"]*" \/>/,
      `<meta name="description" content="${escapeHtml(metaDescription)}" />`,
    ],
    [
      /<meta name="keywords" content="[^"]*" \/>/,
      `<meta name="keywords" content="${escapeHtml(metaKeywords)}" />`,
    ],
    [
      /<link rel="canonical" href="[^"]*" \/>/,
      `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    ],
    [
      /<meta property="og:type" content="[^"]*" \/>/,
      `<meta property="og:type" content="${escapeHtml(type)}" />`,
    ],
    [
      /<meta property="og:url" content="[^"]*" \/>/,
      `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    ],
    [
      /<meta property="og:title" content="[^"]*" \/>/,
      `<meta property="og:title" content="${escapeHtml(fullTitle)}" />`,
    ],
    [
      /<meta property="og:description" content="[^"]*" \/>/,
      `<meta property="og:description" content="${escapeHtml(metaDescription)}" />`,
    ],
    [
      /<meta property="og:image" content="[^"]*" \/>/,
      `<meta property="og:image" content="${escapeHtml(ogImage)}" />`,
    ],
    [
      /<meta property="og:image:alt" content="[^"]*" \/>/,
      `<meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}" />`,
    ],
    [
      /<meta name="twitter:url" content="[^"]*" \/>/,
      `<meta name="twitter:url" content="${escapeHtml(canonical)}" />`,
    ],
    [
      /<meta name="twitter:title" content="[^"]*" \/>/,
      `<meta name="twitter:title" content="${escapeHtml(fullTitle)}" />`,
    ],
    [
      /<meta name="twitter:description" content="[^"]*" \/>/,
      `<meta name="twitter:description" content="${escapeHtml(metaDescription)}" />`,
    ],
    [
      /<meta name="twitter:image" content="[^"]*" \/>/,
      `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`,
    ],
    [
      /<meta name="twitter:image:alt" content="[^"]*" \/>/,
      `<meta name="twitter:image:alt" content="${escapeHtml(ogImageAlt)}" />`,
    ],
  ];

  for (const [pattern, replacement] of replacements) {
    out = out.replace(pattern, () => replacement);
  }

  // article:published_time / modified_time (haber + oyun) — og:type article'dan sonra ekle
  if (type === 'article' && (publishedTime || modifiedTime)) {
    const articleTags = [
      publishedTime
        ? `<meta property="article:published_time" content="${escapeHtml(publishedTime)}" />`
        : '',
      modifiedTime
        ? `<meta property="article:modified_time" content="${escapeHtml(modifiedTime)}" />`
        : '',
    ]
      .filter(Boolean)
      .join('\n    ');
    out = out.replace(
      /(<meta property="og:type" content="[^"]*" \/>)/,
      (m) => `${m}\n    ${articleTags}`
    );
  }

  // Route'a özel JSON-LD şemalarını </head>'den önce ekle
  const jsonLd = buildJsonLdBlock(structuredData);
  if (jsonLd) {
    out = out.replace('</head>', () => `    ${jsonLd}\n  </head>`);
  }

  // Crawlable içerik: #root içine koy. React createRoot mount olunca bu içeriği
  // temizleyip gerçek uygulamayı render eder; botlar ise JS'siz metni görür.
  if (bodyHtml) {
    out = out.replace(
      '<div id="root"></div>',
      () => `<div id="root"><div id="prerender-content">${bodyHtml}</div></div>`
    );
  }

  return out;
}

const SHARE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const shareImageChecks = new Map();
const replacedCovers = [];

/**
 * Başka sitede duran kapak paylaşım kartında kullanılabilir mi: 200 dönmeli, jpeg/png/webp/gif
 * olmalı (SVG'yi sosyal ağlar göstermez) ve 5 MB'ı geçmemeli. Kendi görsellerimiz denetlenmez.
 */
async function shareImageUsable(url) {
  if (!url || isOwnImage(url)) return true;
  if (!shareImageChecks.has(url)) {
    shareImageChecks.set(
      url,
      (async () => {
        try {
          // Paylaşım botu kimliğiyle: bazı siteler tarayıcıya görseli verir, bota 403 döner
          const headers = { 'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)' };
          let res = await fetch(url, { method: 'HEAD', headers, redirect: 'follow', signal: AbortSignal.timeout(10000) });
          if (!res.ok) {
            res = await fetch(url, { headers: { ...headers, Range: 'bytes=0-0' }, redirect: 'follow', signal: AbortSignal.timeout(10000) });
          }
          if (!res.ok) return false;
          const type = res.headers.get('content-type') || '';
          const range = res.headers.get('content-range');
          const size = Number(range ? range.split('/')[1] : res.headers.get('content-length')) || 0;
          return /^image\/(jpeg|png|webp|gif)/i.test(type) && size <= SHARE_IMAGE_MAX_BYTES;
        } catch {
          return false;
        }
      })()
    );
  }
  return shareImageChecks.get(url);
}

function writeRouteHtml(routePath, html) {
  if (routePath === '/') {
    fs.writeFileSync(indexPath, html, 'utf8');
    return;
  }

  const dir = path.join(distDir, routePath.replace(/^\//, ''));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
}

function formatGameRow(row) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    players: row.players,
    difficulty: row.difficulty,
    image: row.image,
    shortDescription: row.short_description,
    description: row.description,
    rules: row.rules,
    tips: row.tips,
    videoUrl: row.video_url,
    videoTitle: row.video_title,
    playTimeMinutes: row.play_time_minutes,
    faq: row.faq,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Markdown'ı düz metne indir (prerender body için). */
function stripMarkdown(md) {
  return String(md || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function listBlock(heading, items, limit) {
  const clean = (items || [])
    .map((x) => (typeof x === 'string' ? x : x?.text || ''))
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, limit);
  if (clean.length === 0) return '';
  return `<h2>${escapeHtml(heading)}</h2><ul>${clean
    .map((s) => `<li>${escapeHtml(s)}</li>`)
    .join('')}</ul>`;
}

/** Oyun sayfası için crawlable body. related: { games, posts } — benzer oyun ve haber linkleri. */
function buildGameBody(game, related = {}) {
  // Sayfadaki görünen H1 ile aynı (GameHeader); marka eki yalnız <title>'da kalır.
  const parts = [buildGameBreadcrumbHtml(game), `<h1>${escapeHtml(`${game.name} Nasıl Oynanır?`)}</h1>`];
  // Sayfanın başındaki soru ve kısa cevap (GameHeader ile aynı metin)
  const question = gameRuleQuestion(game);
  const answer = gameQuickAnswer(game);
  if (answer && question) parts.push(`<h2>${escapeHtml(question)}</h2>`);
  if (answer) parts.push(`<p>${escapeHtml(answer)}</p>`);
  parts.push(buildGuideNavHtml(game.slug));
  if (game.description) {
    parts.push(`<h2>${escapeHtml(`${game.name} nedir?`)}</h2><p>${escapeHtml(stripMarkdown(game.description))}</p>`);
  }
  parts.push(listBlock(`${game.name} nasıl oynanır?`, game.rules, 20));
  parts.push(listBlock('İpuçları', game.tips, 8));
  parts.push(buildGuideSectionsHtml(getGuide(game.slug)?.sections));

  // Oyunla ilgili araç ve liste sayfaları (GameHeader'daki kartlarla aynı)
  const tools = getToolsForGame(game);
  if (tools.length) {
    parts.push(`<ul>${tools.map((t) => `<li><a href="${t.link}">${escapeHtml(t.label)}</a></li>`).join('')}</ul>`);
  }

  // Sayfadaki ve şemadaki SSS ile aynı liste (admin + otomatik, "kaç kişiyle oynanır" dahil)
  const faq = buildGameFaqs(game);
  if (faq.length) {
    parts.push(
      '<h2>Sıkça Sorulan Sorular</h2>' +
        faq
          .map(
            (f) =>
              `<h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p>`
          )
          .join('')
    );
  }
  parts.push(buildGameRelatedHtml(game, related));
  return parts.filter(Boolean).join('\n');
}

/** Haber sayfası için crawlable body. */
function buildNewsBody(post, posts = []) {
  // Haberin tam metni (başlıklar, listeler, linkler) — botlar JS'siz okur
  return buildNewsArticleHtml(post) + buildNewsRelatedHtml(post, posts);
}

async function fetchDynamicRoutes() {
  const routes = [];

  const { data: gamesRaw } = await supabase
    .from('games')
    .select(GAME_PAGE_SELECT)
    .order('updated_at', { ascending: false });

  const { data: newsRaw } = await supabase
    .from('news_posts')
    .select(NEWS_PAGE_SELECT)
    .eq('is_published', true);
  // Zamanlanmış (gelecek tarihli) haberlere link verilmez
  const now = Date.now();
  const newsPosts = newsRaw || [];
  const liveNews = newsPosts
    .filter((post) => !(new Date(post.published_at || post.created_at).getTime() > now))
    .sort((a, b) => new Date(b.published_at || b.created_at) - new Date(a.published_at || a.created_at));

  const gameRows = new Map((gamesRaw || []).map((row) => [row.slug, row]));
  const games = (gamesRaw || []).filter(isPublishableGame).map(formatGameRow);
  const gamesByCategory = {};

  // Kırık, SVG ya da aşırı büyük dış kapak: statik HTML'de (og:image, şema) üretilen kapak kullanılır.
  // Veritabanındaki adres değişmez; sayfa kendi görselini göstermeye devam eder.
  await Promise.all(
    games.map(async (game) => {
      if (await shareImageUsable(game.image)) return;
      replacedCovers.push(`oyun ${game.slug}: ${game.image}`);
      game.image = generatedCoverPath(game);
    })
  );
  const newsShareImage = new Map();
  await Promise.all(
    newsPosts.map(async (post) => {
      if (await shareImageUsable(post.cover_image)) return;
      replacedCovers.push(`haber ${post.slug}: ${post.cover_image}`);
      newsShareImage.set(post.slug, generatedNewsCoverPath(post));
    })
  );

  games.forEach((game) => {
    const meta = buildGameSeoMeta(game);
    routes.push({
      path: `/oyun/${game.slug}`,
      title: meta.title,
      description: meta.description,
      keywords: meta.keywords,
      image: absoluteCover(game),
      imageAlt: `${game.name} — Kuralı Ne?`,
      structuredData: buildGameStructuredData(game),
      bodyHtml: buildGameBody(game, { games, posts: liveNews }),
      pageData: { kind: 'game', slug: game.slug, row: gameRows.get(game.slug) },
    });

    if (game.category) {
      if (!gamesByCategory[game.category]) gamesByCategory[game.category] = [];
      gamesByCategory[game.category].push(game);
    }
  });

  const categoryNames = Object.keys(gamesByCategory).sort((a, b) => a.localeCompare(b, 'tr'));
  Object.entries(gamesByCategory).forEach(([category, categoryGames]) => {
    const meta = buildCategorySeoMeta(category, categoryGames);
    routes.push({
      path: meta.url,
      title: meta.title,
      description: meta.description,
      keywords: meta.keywords,
      bodyHtml: buildCategoryHtml(category, categoryGames, {
        heading: headingFromTitle(meta.title),
        description: CATEGORY_SEO[category]?.description || meta.description,
        categories: categoryNames,
      }),
    });
  });

  // Statik HTML yalnızca indexlenebilir karşılaştırmalar için yazılır; geri kalanı
  // /api/prerender'a düşer ve orada noindex, follow alır.
  generateComparisonPairs(games)
    .filter(({ gameA, gameB }) => isIndexableComparison(gameA, gameB))
    .forEach(({ gameA, gameB }) => {
      const meta = buildComparisonSeoMeta(gameA, gameB);
      routes.push({
        path: meta.url,
        title: meta.title,
        description: meta.description,
        keywords: meta.keywords,
        bodyHtml: `<h1>${escapeHtml(headingFromTitle(meta.title))}</h1><p>${escapeHtml(meta.description || '')}</p>`,
      });
    });

  newsPosts.forEach((row) => {
    // Kapağı kullanılamayan haber: meta, şema ve gövdede üretilen kart; gömülü kayıt (row) aynı kalır
    const post = newsShareImage.has(row.slug) ? { ...row, cover_image: newsShareImage.get(row.slug) } : row;
    const meta = buildNewsSeoMeta({
      slug: post.slug,
      title: post.title,
      subtitle: post.subtitle,
      excerpt: post.excerpt,
      content: post.content,
      coverImage: post.cover_image,
      category: post.category,
      tags: post.tags,
      author: post.author,
      seoTitle: post.seo_title,
      seoDescription: post.seo_description,
      readTimeMinutes: post.read_time_minutes,
      publishedAt: post.published_at,
      createdAt: post.created_at,
      updatedAt: post.updated_at,
    });
    routes.push({
      path: meta.url,
      title: meta.title,
      description: meta.description,
      keywords: meta.keywords,
      image: post.cover_image,
      imageAlt: post.title,
      type: 'article',
      publishedTime: post.published_at || post.created_at,
      modifiedTime: post.updated_at || post.published_at || post.created_at,
      structuredData: buildNewsStructuredData({
        slug: post.slug,
        title: post.title,
        subtitle: post.subtitle,
        excerpt: post.excerpt,
        content: post.content,
        coverImage: post.cover_image,
        category: post.category,
        tags: post.tags,
        author: post.author,
        seoTitle: post.seo_title,
        seoDescription: post.seo_description,
        readTimeMinutes: post.read_time_minutes,
        publishedAt: post.published_at,
        createdAt: post.created_at,
        updatedAt: post.updated_at,
      }),
      bodyHtml: buildNewsBody(post, liveNews),
      pageData: { kind: 'news', slug: canonicalNewsSlug(post.slug), row },
    });
  });

  // Genel gezinme bloğunun altına: ana sayfada son haberler, listelerde tüm oyun ve haber linkleri
  const listHtml = {
    '/': buildHomeSectionsHtml({ categories: categoryNames, tools: SITE_TOOLS }) + buildHomeNewsHtml(newsPosts),
    '/oyunlar': buildGamesListHtml(games),
    '/haberler': buildNewsListHtml(newsPosts),
    '/araclar': buildToolsHubHtml(groupToolsByCategory(), TOOLS_HUB_FAQS),
  };

  return { routes, listHtml };
}

/**
 * Vercel, hiçbir dosya ya da rewrite eşleşmeyen adreste dist/404.html'i 404 koduyla sunar.
 * Sayfa SPA'yı yükler; router da kendi 404 ekranını gösterir. Canonical yok, noindex.
 */
function write404Page(baseHtml) {
  const title = 'Sayfa bulunamadı | Kuralı Ne';
  const description = 'Aradığınız sayfa bulunamadı. Oyun rehberlerine, haberlere ve araçlara ana menüden ulaşabilirsiniz.';
  // baseHtml, prerender içeriği eklenmemiş ham index.html'dir (#root boş).
  const html = stripHomeOnlySchemas(baseHtml)
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/<meta name="title" content="[^"]*" \/>/, `<meta name="title" content="${title}" />`)
    .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${description}" />`)
    .replace(/<meta name="robots" content="[^"]*" \/>/, '<meta name="robots" content="noindex, follow" />')
    .replace(/<meta name="googlebot" content="[^"]*" \/>/, '<meta name="googlebot" content="noindex, follow" />')
    .replace(/\s*<link rel="canonical" href="[^"]*" \/>/, '')
    .replace(/\s*<link rel="alternate" hreflang="[^"]*" href="[^"]*" \/>/g, '');
  fs.writeFileSync(path.join(distDir, '404.html'), html, 'utf8');
}

/** 101 yazbozu telefona kendi adıyla eklenir ve doğrudan yazbozla açılır. */
function withScorepadManifest(html) {
  return html
    .replace('href="/manifest.json"', 'href="/manifest-101.json"')
    .replace(/(<meta name="apple-mobile-web-app-title" content=")[^"]*/, (_, tag) => `${tag}101 Yazboz`);
}

async function main() {
  if (!fs.existsSync(indexPath)) {
    console.warn('⚠️  prerender-meta atlandı: dist/index.html bulunamadı.');
    process.exit(0);
  }

  const baseHtml = fs.readFileSync(indexPath, 'utf8');
  const staticRoutes = getStaticPrerenderRoutes().map((r) => {
    const path = r.path === '' ? '/' : r.path;
    const title = r.title || SITE_CONFIG.name;
    const description = r.description || DEFAULT_META.description;
    // Araç sayfaları: kullanım metni, SSS ve şemalar JS'siz HTML'de de olsun (Yandex, Bing, ilk tarama)
    const tool = path.startsWith('/araclar/');
    return {
      ...r,
      path,
      structuredData: r.structuredData || (tool ? buildToolJsonLd(path) : undefined),
      bodyHtml:
        r.bodyHtml ||
        `<h1>${escapeHtml(headingFromTitle(title))}</h1><p>${escapeHtml(description)}</p>${tool ? buildToolLandingHtml(path) + buildOtherToolsHtml(SITE_TOOLS, path) : ''}${buildStaticPageHtml(path)}`,
    };
  });

  // İsim Şehir cevap sayfaları: veri koddan gelir, DB'ye bağlı değil
  staticRoutes.push(...getIshAnswerRoutes());
  // Oyunların alt sayfaları (/oyun/batak/puanlama ...): veri koddan gelir
  staticRoutes.push(...getGuideRoutes());

  const [{ routes: dynamicRoutes, listHtml }, heroHead] = await Promise.all([fetchDynamicRoutes(), fetchHeroHead()]);
  staticRoutes.forEach((route) => {
    if (listHtml[route.path]) route.bodyHtml += listHtml[route.path];
  });
  const allRoutes = [...staticRoutes, ...dynamicRoutes];

  const seen = new Set();
  const siteFooter = buildSiteFooterHtml();
  let count = 0;

  for (const route of allRoutes) {
    if (!route.path || !route.title) continue;
    const key = route.path;
    if (seen.has(key)) continue;
    seen.add(key);

    // Alt bilgi linkleri her sayfada: kurumsal sayfalar ve ana bölümler JS'siz de bağlı kalsın
    const withFooter = { ...route, bodyHtml: `${route.bodyHtml || ''}${siteFooter}` };
    let html = injectPageData(injectMeta(baseHtml, withFooter), route.pageData);
    if (route.path === '/') html = injectHeroHead(html, heroHead);
    if (route.path === '/araclar/101-yazboz') html = withScorepadManifest(html);
    writeRouteHtml(route.path, html);
    count += 1;
  }

  write404Page(baseHtml);

  if (replacedCovers.length) {
    console.warn(`⚠️  ${replacedCovers.length} dış kapak kullanılamıyor, paylaşım kartında üretilen kapak yazıldı:`);
    replacedCovers.forEach((line) => console.warn(`   - ${line}`));
  }

  console.log(
    `✅ ${count} route prerender edildi (${staticRoutes.length} statik + ${dynamicRoutes.length} dinamik) — ${SITE_CONFIG.url}`
  );
}

main().catch((err) => {
  console.error('❌ prerender-meta hatası:', err);
  process.exit(1);
});
