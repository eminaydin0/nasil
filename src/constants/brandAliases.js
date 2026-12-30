/**
 * Marka adı: schema alternateName, meta keywords ve Hakkımızda metni için tek kaynak.
 *
 * Yalnız gerçek adlar yazılır. Yazım hatası listesi ve "oyunlar nasıl oynanır" gibi genel
 * ifadeler alternateName'e konmaz: Google site adını ve marka eşlemesini bu alandan okur.
 */

export const BRAND_PRIMARY = 'Kuralı Ne?';
export const BRAND_DOMAIN = 'kuraline.xyz';

/** Schema.org alternateName — Knowledge Graph / marka eşlemesi */
export const BRAND_SCHEMA_ALTERNATE_NAMES = ['Kuralı Ne', 'Kuraline', 'kuraline.xyz'];

/** Meta keywords için marka yazımları */
export const BRAND_SEARCH_VARIANTS = ['kuralı ne', 'kurali ne', 'kuraline', 'kuraline.xyz'];

/** Ana sayfa / hakkımızda FAQ */
export const BRAND_FAQS = [
  {
    question: 'Kuralı Ne? nedir?',
    answer:
      'Kuralı Ne? (kuraline.xyz), geleneksel ve dijital oyun kurallarını anlatan Türkçe oyun rehberi platformudur. Yazboz ve skor araçları, oyun haberleri, bedava oyun kampanyaları ve AI asistan sunar.',
  },
  {
    question: 'Kuralı Ne nasıl yazılır?',
    answer: 'Doğru yazım “Kuralı Ne?” şeklindedir. Adresimiz Türkçe karakter olmadan kuraline.xyz’dir.',
  },
];

/** Virgülle birleştirilmiş meta keywords parçası */
export function getBrandKeywordsString(limit = 20) {
  const seen = new Set();
  const out = [];
  for (const v of BRAND_SEARCH_VARIANTS) {
    const key = String(v).trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(v.trim());
    if (out.length >= limit) break;
  }
  return out.join(', ');
}
