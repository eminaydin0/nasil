/**
 * Haberin tam metnini botlar için düz HTML'e çevirir (build prerender + /api/prerender).
 * Tarayıcıda React bu içeriği silip gerçek sayfayı çizer; bu yüzden stil yok, sadece anlam.
 * Tüm metin kaçışlanır; link olarak yalnız http(s) ve site içi yollar kabul edilir.
 */

const SITE_URL = 'https://kuraline.xyz';

export function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHref(href) {
  const value = String(href || '').trim();
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  return null;
}

/** Satır içi: **kalın**, *italik*, `kod`, [etiket](link) */
export function inlineMarkdownToHtml(text) {
  let out = escapeHtml(text);
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label, href) => {
    // href zaten kaçışlandı; &amp; gibi varlıkları geri çevirip denetle
    const raw = href.replace(/&amp;/g, '&');
    const safe = safeHref(raw);
    if (!safe) return label;
    const external = /^https?:\/\//i.test(safe) && !safe.startsWith(SITE_URL);
    return `<a href="${escapeHtml(safe)}"${external ? ' rel="noopener"' : ''}>${label}</a>`;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  return out;
}

/** Blok düzeyi: başlık, paragraf, madde, numaralı liste, alıntı. Görsel ve kod bloğu atlanır. */
export function markdownToHtml(markdown) {
  const lines = String(markdown || '')
    .replace(/\r\n?/g, '\n')
    .replace(/```[\s\S]*?```/g, '')
    .split('\n');

  const html = [];
  let paragraph = [];
  let list = null; // { type: 'ul' | 'ol', items: [] }

  const flushParagraph = () => {
    if (paragraph.length) {
      html.push(`<p>${inlineMarkdownToHtml(paragraph.join(' '))}</p>`);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      html.push(`<${list.type}>${list.items.map((i) => `<li>${inlineMarkdownToHtml(i)}</li>`).join('')}</${list.type}>`);
      list = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    if (/^!\[[^\]]*\]\([^)]*\)$/.test(line)) continue;

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      flushList();
      // Sayfada tek h1 var (haber başlığı); içerik başlıkları h2/h3 olur
      const level = Math.min(Math.max(heading[1].length, 2), 3);
      html.push(`<h${level}>${inlineMarkdownToHtml(heading[2])}</h${level}>`);
      continue;
    }

    const bullet = line.match(/^[-*+]\s+(.+)$/);
    const ordered = line.match(/^\d+[.)]\s+(.+)$/);
    if (bullet || ordered) {
      flushParagraph();
      const type = bullet ? 'ul' : 'ol';
      if (!list || list.type !== type) {
        flushList();
        list = { type, items: [] };
      }
      list.items.push((bullet || ordered)[1]);
      continue;
    }

    const quote = line.match(/^>\s?(.*)$/);
    if (quote) {
      flushParagraph();
      flushList();
      if (quote[1]) html.push(`<blockquote><p>${inlineMarkdownToHtml(quote[1])}</p></blockquote>`);
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();
  return html.join('\n');
}

function formatDateTr(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' });
}

/**
 * @param {object} post news_posts satırı (snake_case) ya da camelCase karşılığı
 */
export function buildNewsArticleHtml(post) {
  const title = post.title || '';
  const subtitle = post.subtitle || post.excerpt || '';
  const author = post.author || 'Kuralı Ne?';
  const published = post.published_at || post.publishedAt || post.created_at || post.createdAt;
  const modified = post.updated_at || post.updatedAt || published;
  const category = post.category || '';
  const tags = Array.isArray(post.tags) ? post.tags : [];
  const cover = post.cover_image || post.coverImage || '';

  const parts = [
    '<article>',
    '<header>',
    `<nav aria-label="Breadcrumb"><a href="/">Ana Sayfa</a> › <a href="/haberler">Haberler</a>${category ? ` › ${escapeHtml(category)}` : ''}</nav>`,
    `<h1>${escapeHtml(title)}</h1>`,
    subtitle ? `<p>${escapeHtml(subtitle)}</p>` : '',
    `<p>Yazar: ${escapeHtml(author)}${
      published ? ` · <time datetime="${escapeHtml(published)}">${escapeHtml(formatDateTr(published))}</time>` : ''
    }${
      modified && modified !== published
        ? ` · Güncellendi: <time datetime="${escapeHtml(modified)}">${escapeHtml(formatDateTr(modified))}</time>`
        : ''
    }</p>`,
    '</header>',
    cover ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(title)}" width="1200" height="630" />` : '',
    markdownToHtml(post.content),
    tags.length ? `<p>Etiketler: ${tags.map((t) => escapeHtml(t)).join(', ')}</p>` : '',
    '</article>',
    `<p><a href="/haberler">Tüm oyun haberleri</a></p>`,
  ];

  return parts.filter(Boolean).join('\n');
}

/** JSON-LD'yi <script> içine güvenle gömmek için (</script> kırılmasını önler) */
export function jsonLdScript(schema) {
  const json = JSON.stringify(schema).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
  return `<script type="application/ld+json" data-prerender="1">${json}</script>`;
}
