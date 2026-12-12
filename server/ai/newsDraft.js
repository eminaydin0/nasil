/**
 * AI haber taslağını panelin beklediği biçime sokar; sınırları zorlar.
 */

function clip(value, max) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

function cleanContent(markdown) {
  return String(markdown || '')
    .replace(/\r\n?/g, '\n')
    // Model yine de H1 ya da "Kaynak:" satırı eklediyse temizle
    .replace(/^#\s+.+\n+/, '')
    .replace(/\n+\**Kaynak\**\s*:.*$/i, '')
    .trim();
}

export function normalizeNewsDraft(raw, payload = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const content = cleanContent(raw.content);
  const title = clip(raw.title, 90);
  if (!title || content.length < 200) return null;

  const categories = payload.categories || [];
  const games = payload.games || [];
  const relatedGame = String(raw.relatedGame || '').trim();
  const source = payload.source || {};

  return {
    title,
    subtitle: clip(raw.subtitle, 160),
    excerpt: clip(raw.excerpt, 160),
    seoTitle: clip(raw.seoTitle || title, 60),
    seoDescription: clip(raw.seoDescription || raw.excerpt, 155),
    category: categories.includes(raw.category) ? raw.category : categories[0] || 'Oyun Dünyası',
    tags: (Array.isArray(raw.tags) ? raw.tags : [])
      .map((t) => String(t).replace(/^#/, '').trim())
      .filter(Boolean)
      .slice(0, 6),
    relatedGame: games.includes(relatedGame) ? relatedGame : '',
    content,
    needsVerification: (Array.isArray(raw.needsVerification) ? raw.needsVerification : [])
      .map((v) => String(v).trim())
      .filter(Boolean)
      .slice(0, 12),
    source: { url: source.url || '', title: source.title || '' },
  };
}
