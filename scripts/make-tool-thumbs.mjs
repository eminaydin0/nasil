/**
 * public/media/tools/*.jpg → küçük WebP kopyalar (sayfada 160px kart, 720px öne çıkan).
 * Yeni araç fotoğrafı ekleyince: node scripts/make-tool-thumbs.mjs
 */
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const dir = path.resolve('public/media/tools');
const SIZES = { sm: 400, md: 960 };

for (const file of fs.readdirSync(dir)) {
  if (!/\.(jpe?g|png)$/i.test(file)) continue;
  const base = file.replace(/\.[^.]+$/, '');
  for (const [suffix, width] of Object.entries(SIZES)) {
    const out = path.join(dir, `${base}-${suffix}.webp`);
    await sharp(path.join(dir, file)).resize({ width, withoutEnlargement: true }).webp({ quality: 72 }).toFile(out);
  }
}
console.log('araç görselleri küçültüldü');
