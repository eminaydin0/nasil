/**
 * index.html ve prerender, botlar için <head>'e title, meta, canonical ve JSON-LD yazar.
 * React 19'da Helmet aynı etiketleri yeniden ekler ama statik olanları silmez; sonuç her
 * sayfada iki title, iki canonical, iki FAQPage olur ve site içi gezinmede statik
 * kopyalar eski sayfada kalır.
 *
 * Bu modül React bir etiket eklediği anda aynı anahtarlı statik kopyayı siler.
 * React'in karşılığını eklemediği statik etiketler (ör. Organization şeması) kalır.
 * JS çalıştırmayan botlar statik etiketleri görmeye devam eder.
 */

function schemaTypes(script) {
  try {
    const data = JSON.parse(script.textContent || 'null');
    const items = Array.isArray(data) ? data : [data];
    const types = [];
    for (const item of items) {
      const nodes = Array.isArray(item?.['@graph']) ? item['@graph'] : [item];
      for (const node of nodes) {
        const type = node?.['@type'];
        if (Array.isArray(type)) types.push(...type);
        else if (type) types.push(type);
      }
    }
    return types;
  } catch {
    return [];
  }
}

/** Aynı işi gören iki etiket aynı anahtarı alır; JSON-LD türlerine göre ayrıca ele alınır. */
function tagKey(el) {
  const tag = el.tagName;
  if (tag === 'TITLE') return 'title';
  if (tag === 'META') {
    const name = el.getAttribute('name');
    if (name) return `meta:name:${name.toLowerCase()}`;
    const property = el.getAttribute('property');
    if (property) return `meta:property:${property.toLowerCase()}`;
    return null;
  }
  if (tag === 'LINK') {
    const rel = (el.getAttribute('rel') || '').toLowerCase();
    if (rel === 'canonical') return 'link:canonical';
    if (rel === 'alternate' && el.hasAttribute('hreflang')) {
      return `link:alternate:${el.getAttribute('hreflang').toLowerCase()}`;
    }
  }
  return null;
}

function isJsonLd(el) {
  return el.tagName === 'SCRIPT' && el.getAttribute('type') === 'application/ld+json';
}

export function dedupeHeadTags() {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  const head = document.head;

  // Uygulama başlamadan önce head'de olan her şey statiktir.
  const staticTags = new Map();
  const staticSchemas = [];
  for (const el of Array.from(head.children)) {
    if (isJsonLd(el)) {
      const types = schemaTypes(el);
      if (types.length) staticSchemas.push({ el, types });
      continue;
    }
    const key = tagKey(el);
    if (!key) continue;
    if (!staticTags.has(key)) staticTags.set(key, []);
    staticTags.get(key).push(el);
  }

  const reactSchemaTypes = new Set();
  const staticSchemaEls = new Set(staticSchemas.map(({ el }) => el));

  const handleSchema = (el) => {
    if (staticSchemaEls.has(el)) return;
    schemaTypes(el).forEach((type) => reactSchemaTypes.add(type));
    // Bütün türleri React tarafından yeniden verilmiş statik şemayı kaldır.
    for (let i = staticSchemas.length - 1; i >= 0; i -= 1) {
      const { el: staticEl, types } = staticSchemas[i];
      if (types.every((type) => reactSchemaTypes.has(type))) {
        staticEl.remove();
        staticSchemas.splice(i, 1);
      }
    }
  };

  const handleHeadTag = (el) => {
    const key = tagKey(el);
    if (!key || !staticTags.has(key)) return;
    staticTags.get(key).forEach((staticEl) => staticEl.remove());
    staticTags.delete(key);
  };

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType !== 1) return;
        if (node.parentNode === head) handleHeadTag(node);
        // React 19 meta/title'ı head'e taşır, JSON-LD script'lerini ise sayfa gövdesinde bırakır.
        if (staticSchemas.length) {
          if (isJsonLd(node)) handleSchema(node);
          else if (node.firstElementChild) {
            node.querySelectorAll('script[type="application/ld+json"]').forEach(handleSchema);
          }
        }
      });
    }
    if (!staticTags.size && !staticSchemas.length) observer.disconnect();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  // Yalnız ilk sayfanın statik kopyaları hedef; React'in karşılığını hiç vermediği statik
  // etiketler (ör. alt sayfada Organization) kalır. Uygulama yüklendikten sonra izlemeyi bırak.
  setTimeout(() => observer.disconnect(), 30000);
}
