import { slugify } from '../utils/slugify.js';

/**
 * Karşılaştırma sayfası yalnızca aynı oyun ailesindeyse indexlenir.
 * Aynı kategorideki alakasız çiftler (Elden Ring vs Valorant) sitemap'e girmez.
 */
export function comparisonFamily(game) {
  const text = slugify(`${game?.name || ''} ${game?.slug || ''}`).replace(/-/g, ' ');

  if (/okey/.test(text)) return 'okey';
  if (/batak/.test(text)) return 'batak';
  if (/pisti|canak|papaz/.test(text)) return 'iskambil';
  if (/satranc|dama/.test(text)) return 'satranc-dama';
  if (/tavla/.test(text)) return 'tavla';
  if (/monopoly/.test(text)) return 'monopoly';
  if (/\buno\b/.test(text)) return 'uno';
  if (/jenga/.test(text)) return 'jenga';
  if (/tabu/.test(text)) return 'tabu';
  if (/saklambac|korebe|istop|yakan-top|yakan top|mendil/.test(text)) return 'sokak';
  return null;
}

export function isSameFamily(gameA, gameB) {
  if (!gameA?.slug || !gameB?.slug || gameA.slug === gameB.slug) return false;
  const familyA = comparisonFamily(gameA);
  const familyB = comparisonFamily(gameB);
  return Boolean(familyA && familyA === familyB);
}

/**
 * Karşılaştırma sayfaları şimdilik indexlenmez ve sitemap'e girmez.
 * Search Console bunları "Tarandı - dizine eklenmemiş" diye işaretledi
 * (otomatik, ince içerik). Özgün içerikli birkaç çift hazır olunca
 * INDEXABLE_COMPARISONS'a eklenir; sayfalar erişilebilir kalır (noindex, follow).
 */
export const INDEXABLE_COMPARISONS = new Set([
  // 'batak-vs-eşli-batak',
]);

export function comparisonKey(gameA, gameB) {
  const [slugA, slugB] = [gameA?.slug, gameB?.slug].sort();
  return `${slugA}-vs-${slugB}`;
}

export function isIndexableComparison(gameA, gameB) {
  return isSameFamily(gameA, gameB) && INDEXABLE_COMPARISONS.has(comparisonKey(gameA, gameB));
}
