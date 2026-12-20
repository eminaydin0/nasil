/**
 * Araç sayfalarının botlara giden metni ve şemaları (build: scripts/prerender-meta.js).
 * Sayfadaki kapalı "Merak edilenler" bölümüyle aynı metin: TOOL_LANDING.
 * React yüklenince #prerender-content silinir, gerçek araç çizilir.
 */
import { TOOL_LANDING } from '../constants/toolLandingCopy.js';
import { generateBreadcrumbSchema, generateFAQSchema } from '../constants/seo.js';
import { buildToolStructuredData } from './seoEngine.js';
import { TOOL_NAMES } from './seoMeta.js';
import { escapeHtml } from './newsServerHtml.js';

const slugOf = (path) => String(path || '').replace(/^\/araclar\//, '').replace(/\/$/, '');

/** Kullanım metni, adımlar, SSS ve ilgili bağlantılar; aracın metni yoksa boş. */
export function buildToolLandingHtml(path) {
  const landing = TOOL_LANDING[slugOf(path)];
  if (!landing) return '';
  const parts = [
    `<h2>${escapeHtml(landing.h2)}</h2>`,
    ...landing.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`),
  ];
  if (landing.steps?.length) {
    parts.push(`<h2>Nasıl kullanılır</h2><ol>${landing.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>`);
  }
  if (landing.faqs?.length) {
    parts.push(
      '<h2>Sık sorulan sorular</h2>',
      ...landing.faqs.map((f) => `<h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p>`)
    );
  }
  if (landing.related?.length) {
    parts.push(`<p>İlgili: ${landing.related.map((r) => `<a href="${escapeHtml(r.to)}">${escapeHtml(r.label)}</a>`).join(' · ')}</p>`);
  }
  return parts.join('');
}

/** Çalışan sayfadaki şemalarla aynı: uygulama, SSS ve içerik haritası. */
export function buildToolJsonLd(path) {
  const slug = slugOf(path);
  const landing = TOOL_LANDING[slug];
  return [
    buildToolStructuredData(path, { seoUrl: path, seoDescription: landing?.seoDescription }),
    landing?.faqs?.length ? generateFAQSchema(landing.faqs) : null,
    // ToolLayout'taki içerik haritasıyla aynı
    generateBreadcrumbSchema([
      { name: 'Oyun Araçları', url: '/araclar' },
      { name: TOOL_NAMES[slug] || slug, url: null },
    ]),
  ].filter(Boolean);
}
