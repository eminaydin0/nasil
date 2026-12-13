import { slugify } from './slugify.js';

/**
 * Bulunamayan oyun slug'ı için kayıtlı karşılığını arar.
 * "düz-okey" ile "duz-okey" aynı oyunu gösterir: hangisi veritabanındaysa o döner.
 * Böylece Türkçe karakterli eski adresler ASCII slug'a (ya da tersine) 301 ile gider
 * ve slug değişikliği ile deploy'un hangi sırayla yapıldığı önemli olmaz.
 */
export function findSlugAlias(requested, knownSlugs = []) {
  let decoded = String(requested || '');
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // bozuk % dizisi: olduğu gibi kullan
  }
  const key = slugify(decoded);
  if (!key) return null;
  const match = knownSlugs.find((slug) => slug && slug !== decoded && slugify(slug) === key);
  return match || null;
}

/** /oyun/{slug} yolu; Türkçe karakter kalmışsa Location başlığı için kodlanır. */
export function gamePath(slug) {
  return `/oyun/${encodeURIComponent(slug)}`;
}
