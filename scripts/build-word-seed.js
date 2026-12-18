/**
 * Başlangıç sözlüğü: supabase/seed/words/<kategori>.txt|csv → supabase/seed/sql/word-dictionary-NN.sql
 * Her satır bir kelime; dosya adının ilk noktaya kadarki kısmı kategori anahtarıdır (isim, sehir, nehir-dag…).
 * Aynı kategoriye birden çok kaynak eklenebilir: isim.txt + isim.turkce_isimler.csv.
 * .csv dosyalarında ilk sütun okunur (başlık satırı atlanır); dış kaynak olduğu için ek süzgeçten geçer:
 * anlamsızlık kuralına takılan satırlar (isimlerde ayrıca q, w, x içerenler) alınmaz.
 *
 *   npm run build:words          SQL'i yazar, tekrarları ve şüpheli satırları raporlar
 *   npm run build:words -- --check   yalnız denetler (hata varsa çıkış kodu 1)
 */
import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CATEGORY_LABELS,
  cleanAnswer,
  gibberishReason,
  matchKey,
  normalizeWord,
  startingLetter,
} from '../supabase/functions/_shared/wordRules.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'supabase/seed/words');
const outDir = join(root, 'supabase/seed/sql');
const checkOnly = process.argv.includes('--check');

const sql = (text) => `'${String(text).replace(/'/g, "''")}'`;
const turkishCap = (word) => word.charAt(0).toLocaleUpperCase('tr-TR') + word.slice(1);
const seenByCategory = new Map();
const rows = [];
const problems = [];
const warnings = [];
const summary = [];

// Elle hazırlanan .txt önce okunur; dış kaynak .csv yalnız eksikleri tamamlar
const files = readdirSync(dir)
  .filter((f) => /\.(txt|csv)$/.test(f))
  .sort((a, b) => Number(a.endsWith('.csv')) - Number(b.endsWith('.csv')) || a.localeCompare(b));
const foldedByCategory = new Map();

for (const file of files) {
  const category = file.split('.')[0];
  const csv = file.endsWith('.csv');
  if (!/^[a-z0-9-]{1,30}$/.test(category)) {
    problems.push(`${file}: geçersiz kategori adı`);
    continue;
  }
  if (!CATEGORY_LABELS[category]) warnings.push(`${file}: oyunda bu başlık yok (yine de yüklenir)`);
  if (!seenByCategory.has(category)) seenByCategory.set(category, new Map());
  const seen = seenByCategory.get(category);
  if (!foldedByCategory.has(category)) foldedByCategory.set(category, new Set());
  const folded = foldedByCategory.get(category);
  let count = 0;
  let filtered = 0;
  let overlap = 0;
  readFileSync(join(dir, file), 'utf8')
    .split(/\r?\n/)
    .forEach((line, i) => {
      let raw = line.replace(/^\uFEFF/, '').trim();
      if (!raw || raw.startsWith('#')) return;
      if (csv) {
        raw = raw.split(',')[0].trim();
        if (i === 0 && /^(name|isim|ad)$/i.test(raw)) return;
        // q/w/x: isim listesindeki yabancı adlar için; şehirlerde (Warszawa, Quebec) normal
        if ((category === 'isim' && /[qwx]/i.test(raw)) || gibberishReason(raw)) {
          filtered += 1;
          return;
        }
        raw = turkishCap(raw);
      }
      const word = cleanAnswer(raw);
      const normalized = normalizeWord(word);
      const where = `${file}:${i + 1} "${raw}"`;
      if (!normalized) return problems.push(`${where}: boş`);
      if (word.length > 60) return problems.push(`${where}: çok uzun`);
      // Dış kaynakta "Yildiz" / "Yıldız" gibi Türkçe karaktersiz kopyalar alınmaz (eşleşme zaten aynı)
      if (csv && folded.has(matchKey(category, word))) {
        overlap += 1;
        return;
      }
      if (seen.has(normalized)) {
        // Farklı kaynaklar arasındaki örtüşme olağan; yalnız aynı dosyadaki tekrar uyarılır
        if (seen.get(normalized).file === file) warnings.push(`${where}: tekrar (${seen.get(normalized).line}. satırla aynı), atlandı`);
        return;
      }
      seen.set(normalized, { file, line: i + 1 });
      folded.add(matchKey(category, word));
      // Markalarda kısaltma olağan (BMW, LG); diğer kategorilerde şüpheli satırlar raporlanır
      const odd = category === 'marka' ? null : gibberishReason(word);
      if (odd) warnings.push(`${where}: kural "${odd}" diyor; kelime sözlükte olduğu için oyunda geçerli sayılacak`);
      rows.push({ word, normalized, folded: matchKey(category, word), category, letter: startingLetter(word) });
      count += 1;
    });
  const notes = [filtered && `${filtered} satır süzüldü`, overlap && `${overlap} tekrar/yazım çeşidi atlandı`].filter(Boolean);
  summary.push(`${file.padEnd(26)} ${String(count).padStart(5)} yeni${notes.length ? ` (${notes.join(', ')})` : ''}`);
}

console.log(summary.join('\n'));
console.log(`${'toplam'.padEnd(26)} ${String(rows.length).padStart(5)}`);
if (warnings.length) console.log(`\nUyarılar (${warnings.length}):\n  ${warnings.join('\n  ')}`);
if (problems.length) {
  console.error(`\nHatalar (${problems.length}):\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
if (checkOnly) process.exit(0);

// SQL Editor'ün rahat çalıştırabilmesi için 10 bin satırlık parçalar (~650 KB)
const PART_ROWS = 10000;
const insert = (list) =>
  `INSERT INTO public.word_dictionary (word, normalized_word, folded_word, category, starting_letter, source) VALUES\n${list
    .map((r) => `  (${sql(r.word)}, ${sql(r.normalized)}, ${sql(r.folded)}, ${sql(r.category)}, ${sql(r.letter)}, 'seed')`)
    .join(',\n')}\nON CONFLICT (category, normalized_word) DO NOTHING;`;

mkdirSync(outDir, { recursive: true });
for (const old of readdirSync(outDir).filter((f) => /^word-dictionary-\d+\.sql$/.test(f))) unlinkSync(join(outDir, old));
const parts = Math.ceil(rows.length / PART_ROWS);
for (let p = 0; p < parts; p += 1) {
  const part = rows.slice(p * PART_ROWS, (p + 1) * PART_ROWS);
  const statements = [];
  for (let i = 0; i < part.length; i += 500) statements.push(insert(part.slice(i, i + 500)));
  const name = `word-dictionary-${String(p + 1).padStart(2, '0')}.sql`;
  writeFileSync(
    join(outDir, name),
    `-- İsim Şehir başlangıç sözlüğü, parça ${p + 1}/${parts} (${part.length} kelime; toplam ${rows.length}).\n` +
      `-- Üreten: npm run build:words — elle düzenlemeyin; supabase/seed/words/ dosyalarını düzenleyip yeniden üretin.\n` +
      `-- Önce supabase/create-word-validation.sql çalıştırılmış olmalı. Parçalar sırayla, tekrar çalıştırmak güvenli.\n\n` +
      `BEGIN;\n\n${statements.join('\n\n')}\n\nCOMMIT;\n`
  );
  console.log(`→ ${join(outDir, name).replace(`${root}/`, '')}`);
}
