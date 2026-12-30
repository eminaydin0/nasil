/**
 * Title ve description tek kaynak.
 * Helmet, api/prerender.js, scripts/prerender-meta.js ve sitemap burayı kullanır.
 * .ts değil: bu dosyayı Vite derlemeden Node (prerender, sitemap, test) doğrudan import eder.
 */
import { isDigitalGameCategory } from '../constants/digitalGames.js';

export const BRAND = 'Kuralı Ne';
export const TITLE_LIMIT = 60;
export const DESC_MIN = 140;
export const DESC_MAX = 160;

const BRAND_TAIL = ` | ${BRAND}`;

export const TOOL_NAMES = {
  '101-yazboz': '101 Okey Yazboz',
  'okey-sayaci': 'Okey Puan Sayacı',
  'batak-yazboz': 'Batak & King Yazboz',
  'takim-olusturucu': 'Takım Oluşturucu',
  'halisaha-takim-olusturucu': 'Halı Saha Takım Oluşturucu',
  'karar-carki': 'Karar Çarkı',
  'kura-cek': 'Kura Çekme',
  'tombala': 'Tombala',
  'isim-sehir-hayvan': 'İsim Şehir Hayvan',
  'sessiz-sinema': 'Sessiz Sinema Kelime Üretici',
  'zar-at': 'Zar At',
  'skor-tablosu': 'Skor Tablosu',
};

function clean(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

function hasBrand(title) {
  const lower = clean(title).toLocaleLowerCase('tr-TR');
  return lower.includes('kuralı ne') || lower.includes('kurali ne');
}

/** Markası yazılmış başlığa dokunmaz. Yazılmamışsa `| Kuralı Ne` ekler. */
export function withBrand(title, fallback = BRAND) {
  const value = clean(title);
  if (!value) return fallback;
  if (hasBrand(value)) return value;
  return `${value}${BRAND_TAIL}`;
}

function pickStep(steps) {
  for (const step of steps) {
    if (step && step.length <= TITLE_LIMIT) return step;
  }
  return steps[steps.length - 1] || BRAND;
}

function shrinkName(name, suffix) {
  const budget = TITLE_LIMIT - suffix.length;
  const label = clean(name);
  if (label.length <= budget) return `${label}${suffix}`;
  const cut = label.slice(0, Math.max(1, budget - 1)).trim();
  return `${cut}…${suffix}`;
}

/** Son ünlüye göre mı / mi / mu / mü. */
export function questionParticle(phrase) {
  const vowels = clean(phrase).toLocaleLowerCase('tr-TR').match(/[aeıioöuü]/g);
  const last = vowels ? vowels[vowels.length - 1] : 'e';
  if (last === 'a' || last === 'ı') return 'mı';
  if (last === 'o' || last === 'u') return 'mu';
  if (last === 'ö' || last === 'ü') return 'mü';
  return 'mi';
}

/**
 * <title> metninden sayfa içi H1 üretir: sondaki marka ekini atar
 * ("X | Kuralı Ne", "X - Kuralı Ne?", "X — Kuralı Ne? | ..."). Baştaki marka korunur.
 */
export function headingFromTitle(title) {
  const text = clean(title);
  const stripped = text.replace(/\s*[|\-–—]\s*Kuralı Ne\??(\s*\|.*)?$/i, '').trim();
  return stripped || text;
}

/**
 * Search Console'a göre oyuna özel başlık: aranan soru başlıkta dursun.
 * saklambac: "saklambaç kaç kişiyle oynanır" ve türevleri 3 ayda ~1.250 gösterim, 9-10. sıra (Aralık 2026).
 */
const GAME_TITLES = {
  // Gösterimi getiren "kaç kişiyle oynanır" ifadesi bitişik kalır
  saklambac: 'Saklambaç Nasıl Oynanır, Kaç Kişiyle Oynanır?',
  batak: 'Batak Nasıl Oynanır? Kuralları ve Puanlama',
  '101-okey': '101 Okey Nasıl Oynanır? Kuralları ve Cezaları',
  okey: 'Okey Nasıl Oynanır? Kuralları ve Taşları',
  pisti: 'Pişti Nasıl Oynanır? Kuralları ve Puanlama',
  king: 'King Nasıl Oynanır? Kuralları ve Puanlama',
  tavla: 'Tavla Nasıl Oynanır? Kuralları ve Dizilişi',
};

/**
 * Oyuncu sayısı alanından ("3+ kişi", "2-4 oyuncu", "4 kişi", "4+ oyuncu (takımlar)") doğal cümle.
 * Okunamazsa boş döner; çağıran eski yola düşer.
 */
export function playerAnswer(name, players, { short = false } = {}) {
  const value = clean(players);
  const label = clean(name);
  if (!value || !label) return '';
  const teams = /takım/i.test(value) && !short ? ' Oyuncular takımlara ayrılır.' : '';
  const range = value.match(/^(\d+)\s*[-–]\s*(\d+)/);
  if (range) return `${label} ${range[1]} ile ${range[2]} kişi arasında oynanır.${teams}`;
  const plus = value.match(/^(\d+)\s*\+/);
  if (plus) {
    if (plus[1] === '1') return short ? `${label} tek başına da oynanır.` : `${label} tek başına da oynanır, kalabalık bir grupla da.`;
    if (short) return `${label} en az ${plus[1]} kişiyle oynanır.`;
    return `${label} en az ${plus[1]} kişiyle oynanır, daha kalabalık gruplarla da oynanabilir.${teams}`;
  }
  const single = value.match(/^(\d+)\s*(kişi|oyuncu)?\s*$/i);
  if (single) return `${label} ${single[1]} kişiyle oynanır.${teams}`;
  return '';
}

export function gameTitle(game) {
  const name = clean(game?.name);
  if (!name) return `Oyun Rehberi${BRAND_TAIL}`;
  const preset = GAME_TITLES[game?.slug];
  if (preset) return pickStep([withBrand(preset), shrinkName(preset, BRAND_TAIL)]);
  const digital = isDigitalGameCategory(game?.category);
  if (digital) {
    return pickStep([
      `${name} Rehberi: Nasıl Oynanır, İpuçları${BRAND_TAIL}`,
      `${name} Rehberi: Nasıl Oynanır${BRAND_TAIL}`,
      `${name} Rehberi${BRAND_TAIL}`,
      shrinkName(name, ` Rehberi${BRAND_TAIL}`),
    ]);
  }
  // Marka yalnız sonda durur. "X Kuralı Ne?" kalıbı marka adıyla aynı olduğundan onlarca sayfa
  // "kuralı ne" aramasında ana sayfayla yarışıyordu; soru sayfanın içinde H2 olarak kalır.
  const players = playerAnswer(name, game?.players);
  return pickStep([
    players ? `${name} Nasıl Oynanır? Kuralları, Kaç Kişiyle${BRAND_TAIL}` : `${name} Nasıl Oynanır? Kuralları ve İpuçları${BRAND_TAIL}`,
    `${name} Nasıl Oynanır? Kuralları${BRAND_TAIL}`,
    `${name} Nasıl Oynanır?${BRAND_TAIL}`,
    `${name} Kuralları${BRAND_TAIL}`,
    shrinkName(name, BRAND_TAIL),
  ]);
}

/** Fiziksel oyun sayfasının başındaki soru başlığı: "Körebe kuralı ne?" Dijital oyunda boş. */
export function gameRuleQuestion(game) {
  const name = clean(game?.name);
  if (!name || isDigitalGameCategory(game?.category)) return '';
  return `${name} kuralı ne?`;
}

/**
 * O sorunun kısa cevabı: kısa tanım, oyuncu sayısı ve ilk kural. Sayfanın başında (GameHeader)
 * ve statik HTML'de aynı metin kullanılır.
 */
export function gameQuickAnswer(game) {
  const rules = Array.isArray(game?.rules) ? game.rules : [];
  const first = typeof rules[0] === 'string' ? rules[0] : rules[0]?.text;
  const short = game?.shortDescription || game?.short_description;
  return [short, game?.players ? `Oyuncu sayısı: ${game.players}.` : '', first || '']
    .map(clean)
    .filter(Boolean)
    .join(' ');
}

export function comparisonTitle(gameA, gameB) {
  const a = clean(gameA?.name);
  const b = clean(gameB?.name);
  if (!a || !b) return `Oyun Karşılaştırma${BRAND_TAIL}`;
  const left = `${a} ${questionParticle(a)}`;
  const right = `${b} ${questionParticle(b)}`;
  const question = `${left} ${right}?`;
  return pickStep([
    `${question} Farkları ve Hangisi Daha İyi${BRAND_TAIL}`,
    `${question} Hangisi Daha İyi${BRAND_TAIL}`,
    `${question}${BRAND_TAIL}`,
    shrinkName(question, BRAND_TAIL),
  ]);
}

export function categoryTitle(categoryName) {
  const name = clean(categoryName);
  if (!name) return `Oyun Kategorileri${BRAND_TAIL}`;
  return pickStep([
    `${name} Kuralları ve Rehberleri${BRAND_TAIL}`,
    `${name} Kuralları${BRAND_TAIL}`,
    shrinkName(name, ` Kuralları${BRAND_TAIL}`),
  ]);
}

const TOOL_TITLES = {
  '101-yazboz': '101 Okey Yazboz Online - Ücretsiz Skor Tablosu',
  'okey-sayaci': 'Okey Puan Sayacı Online - Ücretsiz Ceza Takibi',
  'batak-yazboz': 'Batak & King Yazboz Online - Ücretsiz Skor',
  'takim-olusturucu': 'Takım Oluşturucu Online - Ücretsiz Dağıtım',
  'halisaha-takim-olusturucu': 'Halı Saha Takım Oluşturucu - Ücretsiz Diziliş',
  'karar-carki': 'Karar Çarkı Online - Ücretsiz Şans Çarkı',
  'kura-cek': 'Kura Çekme Online - Ücretsiz İsim Çekilişi',
  tombala: 'Online Tombala Oyna - Kart Dağıt ya da Yazdır',
  'isim-sehir-hayvan': 'İsim Şehir Hayvan Online Oyna - Arkadaşlarla',
  'sessiz-sinema': 'Sessiz Sinema Kelime Üretici - Film, Dizi, Kitap',
  'zar-at': 'Zar At Online - Ücretsiz Zar Simülatörü',
  'skor-tablosu': 'Skor Tablosu Online - Ücretsiz Puan Takibi',
};

export function toolTitle(nameOrSlug) {
  const preset = TOOL_TITLES[nameOrSlug];
  if (preset) return pickStep([withBrand(preset), shrinkName(preset, BRAND_TAIL)]);
  const name = clean(TOOL_NAMES[nameOrSlug] || nameOrSlug);
  if (!name) return `Oyun Araçları${BRAND_TAIL}`;
  return pickStep([
    `${name} - Ücretsiz Online${BRAND_TAIL}`,
    `${name}${BRAND_TAIL}`,
    shrinkName(name, BRAND_TAIL),
  ]);
}

export function formatPlayTime(minutes) {
  const value = Number(minutes);
  if (!value || value <= 0 || !Number.isFinite(value)) return '';
  if (value < 60) return `${value} dakika`;
  const hours = Math.floor(value / 60);
  const rest = value % 60;
  return rest ? `${hours} saat ${rest} dk` : `${hours} saat`;
}

function asList(value) {
  if (Array.isArray(value)) return value.map((item) => clean(item)).filter(Boolean);
  if (typeof value === 'string' && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return asList(parsed);
    } catch {
      return [clean(value)];
    }
  }
  return [];
}

function sentences(text) {
  return clean(text)
    .split(/(?<=[.!?])\s+/)
    .map((part) => clean(part))
    .filter(Boolean);
}

function endSentence(text) {
  const value = clean(text);
  if (!value) return '';
  if (/[.!?…]$/.test(value)) return value;
  return `${value}.`;
}

function playerSentence(players) {
  const value = clean(players);
  if (!value) return '';
  if (/kişi|oyuncu|kişilik/i.test(value)) return `${value} ile oynanır`;
  if (/^\d+\s*\+?$/.test(value) || /^\d+\s*-\s*\d+$/.test(value)) return `${value} kişi ile oynanır`;
  return `${value} ile oynanır`;
}

function mentionsPlayers(text, players) {
  if (!players) return true;
  const lower = text.toLocaleLowerCase('tr-TR');
  const needle = players.toLocaleLowerCase('tr-TR');
  if (lower.includes(needle)) return true;
  const num = players.match(/\d+/);
  return Boolean(num && lower.includes(num[0]) && /kişi|oyuncu|kişilik/.test(lower));
}

export function clampDescription(text, min = DESC_MIN, max = DESC_MAX) {
  const value = clean(text);
  if (value.length <= max) return value;
  const slice = value.slice(0, max + 1);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = (lastSpace >= min ? slice.slice(0, lastSpace) : value.slice(0, max)).trim();
  return cut.replace(/[\s,;:–—-]+$/, '');
}

function normalizeGame(game) {
  return {
    name: clean(game?.name),
    category: clean(game?.category),
    players: clean(game?.players),
    difficulty: clean(game?.difficulty),
    playTimeMinutes: game?.playTimeMinutes ?? game?.play_time_minutes ?? null,
    shortDescription: clean(game?.shortDescription ?? game?.short_description),
    description: clean(game?.description),
    rules: asList(game?.rules),
  };
}

/**
 * 140-160 karakter. İlk cümle oyunun kendi kural özeti;
 * oyuncu sayısı ve süre metinde yoksa eklenir. Uydurma dolgu yok.
 */
export function gameDescription(game) {
  const g = normalizeGame(game);
  const bits = [];
  const seen = new Set();

  const push = (raw) => {
    const sentence = endSentence(raw);
    if (!sentence) return;
    const key = sentence.toLocaleLowerCase('tr-TR');
    if (seen.has(key)) return;
    seen.add(key);
    bits.push(sentence);
  };

  const physicalGame = !isDigitalGameCategory(g.category);
  // Kişi sayısı ilk cümlede söylendiğinde tanımdaki aynı bilgi tekrar edilmez
  const shortBits = sentences(
    physicalGame && clean(g.players)
      ? clean(g.shortDescription).replace(/,?\s*(?:evde\s+)?(?:en az\s+)?(?:\d+|iki|üç|dört|beş|altı)(?:\s*(?:-|ile)\s*\d+)?\s+kişiyle oynanan/giu, '')
      : g.shortDescription,
  );
  // Fiziksel oyunda ilk cümle "kaç kişiyle oynanır" sorusunun cevabı
  let answer = physicalGame ? playerAnswer(g.name, g.players) : '';
  // Oyunun kendi tanım cümlesi sığmıyorsa cevabın kısa hali kullanılır
  if (answer && shortBits[0] && `${answer} ${endSentence(shortBits[0])}`.length > DESC_MAX) {
    answer = playerAnswer(g.name, g.players, { short: true });
  }
  if (answer) push(answer);
  push(shortBits[0]);
  if (!answer && g.players && !mentionsPlayers(bits.join(' '), g.players)) {
    push(playerSentence(g.players));
  }
  const time = formatPlayTime(g.playTimeMinutes);
  if (time && !/dakika|saat|süre/i.test(bits.join(' '))) {
    push(`Süre yaklaşık ${time}`);
  }
  shortBits.slice(1).forEach(push);
  g.rules.forEach((rule) => push(sentences(rule)[0] || rule));
  sentences(g.description).forEach(push);
  if (g.difficulty) push(`Zorluk: ${g.difficulty}`);

  // Bütün cümleler sığdığı sürece eklenir; sığmayan atlanır, sonraki kısa cümle denenir.
  // Hâlâ kısa kalırsa sığmayan ilk cümle kesilip "…" ile biter: yarım cümle nokta ile bitmez.
  let text = '';
  let skipped = '';
  for (const bit of bits) {
    const next = text ? `${text} ${bit}` : bit;
    if (next.length <= DESC_MAX) {
      text = next;
      if (text.length >= DESC_MIN) break;
    } else if (!skipped) {
      skipped = bit;
    }
  }
  if (text.length < DESC_MIN && skipped) {
    const room = DESC_MAX - (text ? text.length + 1 : 0) - 1;
    const partial = room > 0 ? clampDescription(skipped, 1, room) : '';
    if (partial) text = `${text ? `${text} ` : ''}${partial.replace(/[.!?]$/, '')}…`;
  }
  return clampDescription(text);
}

function clipSentence(text, max) {
  const sentence = endSentence(sentences(text)[0] || text);
  if (!sentence) return '';
  if (sentence.length <= max) return sentence;
  return clampDescription(sentence, 1, max);
}

export function comparisonDescription(gameA, gameB) {
  const a = normalizeGame(gameA);
  const b = normalizeGame(gameB);
  const player = a.players || b.players
    ? `Oyuncu ${a.players || '—'} / ${b.players || '—'}.`
    : '';
  const timeA = formatPlayTime(a.playTimeMinutes);
  const timeB = formatPlayTime(b.playTimeMinutes);
  const time = timeA || timeB ? `Süre ${timeA || '—'} / ${timeB || '—'}.` : '';
  const tail = [player, time].filter(Boolean).join(' ');
  const room = DESC_MAX - (tail ? tail.length + 1 : 0);
  const half = Math.max(36, Math.floor((room - 1) / 2));
  const left = clipSentence(a.shortDescription || a.description, half);
  const right = clipSentence(b.shortDescription || b.description, half);
  let text = [left, right, tail].filter(Boolean).join(' ');

  const extras = [
    sentences(a.description)[1],
    sentences(b.description)[1],
    a.rules[0],
    b.rules[0],
  ];
  for (const extra of extras) {
    if (text.length >= DESC_MIN) break;
    if (!extra) continue;
    const next = `${text} ${endSentence(extra)}`;
    if (next.length <= DESC_MAX) {
      text = next;
      continue;
    }
    const partial = clampDescription(extra, 1, DESC_MAX - text.length - 1);
    if (partial) text = `${text} ${partial}`;
    break;
  }

  return clampDescription(text);
}

export function categoryDescription(categoryName, games = [], seed = '') {
  const name = clean(categoryName);
  const list = (games || []).filter((game) => clean(game?.name));
  const listed = list.slice(0, 4).map((game) => clean(game.name));
  let text = clean(seed);
  if (!text) {
    text = listed.length ? `${name}: ${listed.join(', ')}.` : `${name} kuralları bu sayfada.`;
  }

  for (const game of list) {
    if (text.length >= DESC_MIN && text.length <= DESC_MAX) break;
    const blurb = sentences(
      game.shortDescription || game.short_description || game.description
    )[0];
    if (!blurb || text.includes(blurb.slice(0, 24))) continue;
    const next = `${text} ${endSentence(blurb)}`;
    if (next.length <= DESC_MAX) {
      text = next;
      continue;
    }
    if (text.length < DESC_MIN) {
      const room = DESC_MAX - text.length - 1;
      const partial = clampDescription(blurb, 1, room);
      if (partial) text = `${text} ${partial}`;
    }
    break;
  }

  return clampDescription(text);
}

export function toolDescription(text) {
  let value = clean(text);
  const notes = ['Hesap açmak gerekmez.', 'Tarayıcıda çalışır.'];
  for (const note of notes) {
    if (value.length >= DESC_MIN) break;
    if (value.length + 1 + note.length <= DESC_MAX) value = `${value} ${note}`;
  }
  return clampDescription(value);
}

/**
 * index.html'deki yalnız ana sayfaya ait JSON-LD bloklarını (data-home-only) siler.
 * Diğer sayfalarda marka SSS'si ve tek elemanlı "Ana Sayfa" breadcrumb'ı
 * sayfanın kendi FAQPage / BreadcrumbList şemasıyla çakışıyordu.
 */
export function stripHomeOnlySchemas(html) {
  return String(html).replace(
    /\s*<script type="application\/ld\+json" data-home-only="1">[\s\S]*?<\/script>/g,
    ''
  );
}
