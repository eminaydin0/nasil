/**
 * Oyun mini sitelerinin botlara giden düz HTML'i ve şemaları (build: scripts/prerender-meta.js).
 * Veri: content/gameGuides.js. Çalışan sayfa aynı veriyi components/game/GuideSections.jsx ile çizer.
 */
import { escapeHtml as e } from './newsServerHtml.js';
import { buildBreadcrumbHtml } from './siteLinksHtml.js';
import { withBrand } from './seoMeta.js';
import { categoryPath } from '../utils/categorySlug.js';
import { getToolsForGame } from '../constants/gameTools.js';
import { allGuidePages, getGuide, guideNav, guidePath } from '../content/gameGuides.js';

const SITE_URL = 'https://kuraline.xyz';
const ORG = { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: 'Kuralı Ne?', url: SITE_URL };

function blockHtml(block) {
  if (block.p) return `<p>${e(block.p)}</p>`;
  if (block.note) return `<p>${e(block.note)}</p>`;
  if (block.list) return `<ul>${block.list.map((item) => `<li>${e(item)}</li>`).join('')}</ul>`;
  if (block.steps) return `<ol>${block.steps.map((item) => `<li>${e(item)}</li>`).join('')}</ol>`;
  if (block.table) {
    const { caption, head, rows } = block.table;
    return `<table><caption>${e(caption)}</caption><thead><tr>${head
      .map((cell) => `<th scope="col">${e(cell)}</th>`)
      .join('')}</tr></thead><tbody>${rows
      .map((row) => `<tr>${row.map((cell, i) => (i === 0 ? `<th scope="row">${e(cell)}</th>` : `<td>${e(cell)}</td>`)).join('')}</tr>`)
      .join('')}</tbody></table>`;
  }
  return '';
}

export function buildGuideSectionsHtml(sections = []) {
  return sections.map((s) => `<h2 id="${e(s.id)}">${e(s.title)}</h2>${s.blocks.map(blockHtml).join('')}`).join('');
}

export function buildGuideNavHtml(slug, current = '') {
  const nav = guideNav(slug, current);
  if (!nav) return '';
  const item = (x) => `<li>${x.current ? e(x.label) : `<a href="${e(x.to)}">${e(x.label)}</a>`}</li>`;
  return `<nav aria-label="${e(nav.name)} sayfaları"><strong>${e(nav.name)}</strong><ul>${nav.items.map(item).join('')}</ul>${
    nav.related.length ? `<span>${e(nav.relatedLabel)}</span><ul>${nav.related.map(item).join('')}</ul>` : ''
  }</nav>`;
}

/** Alt sayfanın içerik haritası; son öğenin adresi yok. */
export function guideBreadcrumbs(slug, page) {
  const guide = getGuide(slug);
  return [
    { name: 'Tüm Oyunlar', url: '/oyunlar' },
    { name: guide.category, url: categoryPath(guide.category) },
    { name: guide.name, url: `/oyun/${slug}` },
    { name: page.label, url: null },
  ];
}

export function guideStructuredData(slug, page) {
  const guide = getGuide(slug);
  const url = `${SITE_URL}${guidePath(slug, page.slug)}`;
  const trail = [{ name: 'Ana Sayfa', url: '/' }, ...guideBreadcrumbs(slug, page)];
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: page.heading,
      description: page.description,
      inLanguage: 'tr-TR',
      dateModified: guide.updated,
      author: ORG,
      publisher: ORG,
      mainEntityOfPage: url,
      isPartOf: { '@type': 'WebPage', '@id': `${SITE_URL}/oyun/${slug}`, name: `${guide.name} Nasıl Oynanır?` },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: trail.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.name,
        ...(item.url ? { item: `${SITE_URL}${item.url}` } : {}),
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: page.faqs.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    },
  ];
}

/** Sayfanın sonundaki bağlantılar: ana rehber ve oyunun aracı (React sayfasıyla aynı). */
export function guideNextLinks(slug) {
  const guide = getGuide(slug);
  return [
    { to: `/oyun/${slug}`, label: `${guide.name} nasıl oynanır?`, note: 'Baştan sona kurallar' },
    ...getToolsForGame({ slug, name: guide.name }).map((tool) => ({ to: tool.link, label: tool.label, note: tool.note })),
  ];
}

export function getGuideRoutes() {
  return allGuidePages().map(({ gameSlug, page, path }) => ({
    path,
    title: withBrand(page.seoTitle),
    description: page.description,
    type: 'article',
    structuredData: guideStructuredData(gameSlug, page),
    bodyHtml: [
      buildBreadcrumbHtml(guideBreadcrumbs(gameSlug, page)),
      buildGuideNavHtml(gameSlug, page.slug),
      `<h1>${e(page.heading)}</h1><p>${e(page.intro)}</p>`,
      buildGuideSectionsHtml(page.sections),
      `<h2>Sık sorulan sorular</h2>${page.faqs.map((f) => `<h3>${e(f.question)}</h3><p>${e(f.answer)}</p>`).join('')}`,
      `<ul>${guideNextLinks(gameSlug).map((l) => `<li><a href="${e(l.to)}">${e(l.label)}</a> ${e(l.note)}</li>`).join('')}</ul>`,
    ].join(''),
  }));
}
