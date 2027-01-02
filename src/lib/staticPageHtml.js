/**
 * Sabit sayfaların botlara giden gövde metni (build: scripts/prerender-meta.js).
 * Her metin ilgili sayfada görünen yazının düz halidir; sayfa metni değişirse burası da değişmeli:
 *   /hakkimizda            → src/pages/About/index.jsx
 *   /indirimler            → src/pages/Deals/index.jsx (SSS ortak: constants/dealsCopy.js)
 *   /ucretsiz-oyunlar      → src/pages/FreeGames/index.jsx
 *   /oyun/dost-kazigi/oyna → "Nasıl oynanır?" penceresi (lib/dostKazigi/guide.js)
 *   /oyun/pisti/oyna       → "Nasıl oynanır?" penceresi (lib/pisti/guide.js)
 *   /oyun/batak/oyna       → "Nasıl oynanır?" penceresi (lib/batak/guide.js)
 *   /oyun/satranc/oyna     → "Nasıl oynanır?" penceresi (lib/satranc/guide.js)
 */
import { escapeHtml } from './newsServerHtml.js';
import { SITE_CONFIG } from '../constants/seo.js';
import { BRAND_DOMAIN, BRAND_FAQS } from '../constants/brandAliases.js';
import { DEALS_FAQS } from '../constants/dealsCopy.js';
import { GUIDE, GUIDE_PATH, PLAY_PATH } from './dostKazigi/guide.js';
import * as batak from './batak/guide.js';
import * as pisti from './pisti/guide.js';
import * as satranc from './satranc/guide.js';
import { GAMES, MASA_PATH, MASA_TEXT } from './masa.js';

const e = escapeHtml;
const faqHtml = (faqs) => faqs.map((f) => `<h3>${e(f.question)}</h3><p>${e(f.answer)}</p>`).join('');

function aboutHtml() {
  const name = SITE_CONFIG.name;
  const creator = SITE_CONFIG.creator?.name || '';
  return [
    `<p>${e(name)}, Türk oyuncunun masası için kuralları toparlıyor: net anlatım, ücretsiz araçlar ve topluluk desteği. Geleneksel oyunları dijital ortamda yaşatmak amacıyla ${e(creator)} tarafından geliştirildi. Resmi adresimiz ${e(BRAND_DOMAIN)}.</p>`,
    `<h2>Kuralı Ne? nasıl yazılır?</h2>`,
    faqHtml(BRAND_FAQS),
    `<h2>Misyonumuz</h2><p>Geleneksel Türk oyunlarını ve sevilen kutu/kart oyunlarını doğru kurallarla dijitalde topluyoruz: yeni nesiller öğrenir, eskiler doğruluğu bulur. Rehber sade Türkçe ve her zaman ücretsiz.</p>`,
    `<h2>Vizyonumuz</h2><p>Sokaktan salona kadar her oyunu anlaşılır kılavuzlar ve pratik araçlarla güçlendirmek istiyoruz. Hangi oyunda tartışılırsa tartışılmasın, son söz net bilgi ve iyi masa arkadaşlarına kalsın.</p>`,
    `<h2>Kurumsal</h2><p>Bu site ${e(SITE_CONFIG.company || '')} tarafından yayınlanmaktadır. Yazılım geliştirme ve platform mimarisi ${e(creator)} tarafından yürütülür. Odak noktamız hızlı yüklenen arayüz ve sürekli güncellenen oyun rehberleri.</p>`,
    `<p><a href="/oyunlar">Oyun rehberleri</a> · <a href="/araclar">Oyun araçları</a> · <a href="/iletisim">Bize ulaşın</a></p>`,
  ].join('');
}

function dealsHtml() {
  return [
    '<p>Steam, Epic, GOG ve daha fazlası. Liste mağazaya göre filtrelenir; önerilen, en çok indirim, en ucuz ve en yüksek puana göre sıralanır.</p>',
    '<h2>Sık sorulan sorular</h2>',
    faqHtml(DEALS_FAQS),
    '<p>Tamamen ücretsiz kampanyalar için <a href="/ucretsiz-oyunlar">Bedava Oyunlar</a> sayfasına bakın.</p>',
    '<p>Fiyatlar ABD doları ($) cinsindendir. Kaynak: CheapShark.</p>',
  ].join('');
}

function freeGamesHtml() {
  return [
    '<p>Aktif ücretsiz oyun kampanyaları: Steam, Epic, GOG ve daha fazlası. Kampanyalar bittikçe listeden düşer, yenileri eklendikçe burada görünür.</p>',
    '<p>İndirimdeki oyunlar için <a href="/indirimler">Oyun İndirimleri</a> sayfasına bakın.</p>',
    '<p>Kaynak: GamerPower.</p>',
  ].join('');
}

/** Oyun ekranındaki "Nasıl oynanır?" penceresi yalnız kuralları gösterir; ipucu ve SSS rehber sayfasında kalır. */
function dostKazigiPlayHtml() {
  return [
    `<p>${e(GUIDE.shortDescription)}</p>`,
    `<h2>Nasıl oynanır?</h2><ol>${GUIDE.rules.map((rule) => `<li>${e(rule)}</li>`).join('')}</ol>`,
    `<p><a href="${GUIDE_PATH}">Dost Kazığı kuralları: ayrıntılı rehber</a></p>`,
  ].join('');
}

/** Pişti, Batak ve Satranç masaları: kısa tanıtım ve bu masanın kuralları */
function playHtml(name, { SHORT, RULES, GUIDE_PATH: guide }) {
  return [
    `<p>${e(SHORT)}</p>`,
    `<h2>${name} nasıl oynanır?</h2><ol>${RULES.map((rule) => `<li>${e(rule)}</li>`).join('')}</ol>`,
    `<p><a href="${guide}">${name} kuralları: ayrıntılı rehber</a></p>`,
  ].join('');
}

/** Ortak masa: ne işe yaradığı ve masada açılan oyunlar */
function masaHtml() {
  return [
    `<p>${e(MASA_TEXT.intro)}</p>`,
    `<ul>${MASA_TEXT.points.map((point) => `<li>${e(point)}</li>`).join('')}</ul>`,
    `<h2>Masada hangi oyunlar var?</h2><p>${e(GAMES.map((g) => g.name).join(', '))}.</p>`,
  ].join('');
}

const BUILDERS = {
  [MASA_PATH]: masaHtml,
  '/hakkimizda': aboutHtml,
  '/indirimler': dealsHtml,
  '/ucretsiz-oyunlar': freeGamesHtml,
  [PLAY_PATH]: dostKazigiPlayHtml,
  [pisti.PLAY_PATH]: () => playHtml('Pişti', pisti),
  [batak.PLAY_PATH]: () => playHtml('Batak', batak),
  [satranc.PLAY_PATH]: () => playHtml('Satranç', satranc),
};

/** Başlık ve açıklamanın altına eklenecek gövde; sayfanın özel metni yoksa boş. */
export function buildStaticPageHtml(path) {
  return BUILDERS[path]?.() || '';
}
