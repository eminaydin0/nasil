/**
 * İsim Şehir cevap sayfaları (/araclar/isim-sehir-hayvan/cevaplar[/harf]): adres, başlık, açıklama ve metinler.
 * Saf modül: sayfa (React), prerender, sitemap ve testler aynı metni üretir. Veri: src/data/ishAnswers.js.
 */
import { ALPHABET } from './isimSehirHayvan.js';
import { DESC_MAX, DESC_MIN, clampDescription, withBrand } from './seoMeta.js';

/** Ğ ile kelime başlamaz, sayfası yok. */
export const ANSWER_LETTERS = ALPHABET.filter((l) => l !== 'Ğ');

export const ANSWERS_PATH = '/araclar/isim-sehir-hayvan/cevaplar';

// Türkçe harfler ASCII adreste çakışmasın: C ↔ Ç, I ↔ İ…
const SLUGS = { Ç: 'ch', Ş: 'sh', Ö: 'oe', Ü: 'ue', I: 'noktasiz-i', İ: 'i' };
export const answerSlug = (letter) => SLUGS[letter] || letter.toLowerCase();
const BY_SLUG = Object.fromEntries(ANSWER_LETTERS.map((l) => [answerSlug(l), l]));
export const letterFromSlug = (slug) => BY_SLUG[String(slug || '').toLowerCase()] || null;
export const answerPath = (letter) => `${ANSWERS_PATH}/${answerSlug(letter)}`;
/** Sitemap: cevaplar ana sayfası ve her harf. */
export const answerPagePaths = () => [ANSWERS_PATH, ...ANSWER_LETTERS.map(answerPath)];

export const ANSWER_CATEGORIES = [
  { key: 'isim', label: 'İsim', plural: 'isimler', main: true },
  { key: 'sehir', label: 'Şehir', plural: 'şehirler', main: true },
  { key: 'hayvan', label: 'Hayvan', plural: 'hayvanlar', main: true },
  { key: 'bitki', label: 'Bitki', plural: 'bitkiler', main: true },
  { key: 'esya', label: 'Eşya', plural: 'eşyalar', main: true },
  { key: 'ulke', label: 'Ülke', plural: 'ülkeler', main: true },
  { key: 'meslek', label: 'Meslek', plural: 'meslekler' },
  { key: 'yemek', label: 'Yemek', plural: 'yemekler' },
  { key: 'unlu', label: 'Ünlü', plural: 'ünlüler' },
  { key: 'marka', label: 'Marka', plural: 'markalar' },
  { key: 'renk', label: 'Renk', plural: 'renkler' },
  { key: 'spor', label: 'Spor', plural: 'spor dalları' },
  { key: 'nehir-dag', label: 'Nehir / Dağ', plural: 'nehirler ve dağlar' },
];
const MAIN = ANSWER_CATEGORIES.filter((c) => c.main);

export const CITY_GROUPS = [
  { key: 'il', label: 'İller' },
  { key: 'ilce', label: 'Türkiye’den diğer şehirler ve ilçeler' },
  { key: 'dunya', label: 'Dünyadan şehirler' },
];

/** Bir başlığın bütün cevapları (şehirde il, ilçe, dünya sırasıyla). */
export function answersOf(groups, key) {
  const value = groups?.[key];
  if (!value) return [];
  return Array.isArray(value) ? value : CITY_GROUPS.flatMap((g) => value[g.key] || []);
}
export const countOf = (groups, key) => answersOf(groups, key).length;
export const answerTotal = (groups) => ANSWER_CATEGORIES.reduce((n, c) => n + countOf(groups, c.key), 0);
export const answersSlug = (category) => `${category.key}-cevaplari`;

/** Cümle sonu olarak liste: kısaysa nokta, uzunsa üç nokta ile biter. */
const sentence = (words, max) => (words.length > max ? `${words.slice(0, max).join(', ')}…` : `${words.join(', ')}.`);
const shortest = (words) => [...words].sort((a, b) => a.length - b.length || a.localeCompare(b, 'tr'))[0];
const countPhrase = (groups) =>
  MAIN.filter((c) => countOf(groups, c.key)).map((c) => `${countOf(groups, c.key)} ${c.label.toLocaleLowerCase('tr-TR')}`);
const joinAnd = (parts) => (parts.length > 1 ? `${parts.slice(0, -1).join(', ')} ve ${parts.at(-1)}` : parts[0] || '');

// ─── Harf sayfası ────────────────────────────────────────────────────────

export const answerTitle = (letter) => withBrand(`${letter} ile Başlayan İsim, Şehir, Hayvan, Bitki, Eşya`);
export const answerHeading = (letter) => `${letter} harfiyle isim şehir hayvan cevapları`;

/** 140–160 karakter: sayılar harfe göre değişir, kısa kalırsa ek cümle girer. */
export function answerDescription(letter, groups) {
  let text = `${letter} ile başlayan ${joinAnd(countPhrase(groups))}. İsim şehir hayvanda ${letter} harfi çıkınca bakılacak liste.`;
  for (const note of ['Meslek, yemek ve ünlüler de var.', 'Ücretsiz, üyeliksiz.', 'Harf harf, alfabetik.']) {
    if (text.length >= DESC_MIN) break;
    if (text.length + 1 + note.length <= DESC_MAX) text = `${text} ${note}`;
  }
  return clampDescription(text);
}

/** Giriş: kaç cevap var ve 10 puan için somut öneri (herkesin yazacağı il yerine farklı bir şehir). */
export function answerIntro(letter, groups) {
  const total = answerTotal(groups);
  const parts = [
    `İsim şehir hayvanda ${letter} harfi çıktıysa bu sayfada ${letter} ile başlayan ${total} cevap var: ${joinAnd(countPhrase(groups))}. Listeler oyunun kelime sözlüğünden alındı, her başlık alfabetik sıralı.`,
  ];
  const city = groups.sehir || {};
  const common = city.il?.[0];
  const rare = city.dunya?.[0] || city.ilce?.[0];
  if (common && rare) {
    parts.push(
      `Puanı unutma: kimsenin yazmadığı cevap 10, başkasıyla aynı cevap 5 puan alır. ${letter} turunda çoğu kişi ${city.il.slice(0, 2).join(' ya da ')} gibi bir il yazar; ${rare} yazan farklı cevapla öne geçer.`
    );
  } else {
    const anyCity = shortest(answersOf(groups, 'sehir'));
    const hint = anyCity ? `; ${anyCity} gibi bir şehri bilen tek başına puan toplar` : '';
    parts.push(
      total < 100
        ? `Puanı unutma: kimsenin yazmadığı cevap 10, başkasıyla aynı cevap 5 puan alır. ${letter} zor bir harf, çoğu kişi birkaç başlığı boş bırakır${hint}.`
        : `Puanı unutma: kimsenin yazmadığı cevap 10, başkasıyla aynı cevap 5 puan alır. ${letter} turunda herkesin aklına gelen ilk cevap yerine listeden farklı bir tane seç${hint}.`
    );
  }
  return parts;
}

const PAIRS = { C: 'Ç', Ç: 'C', I: 'İ', İ: 'I', O: 'Ö', Ö: 'O', S: 'Ş', Ş: 'S', U: 'Ü', Ü: 'U', G: 'Ğ' };

/** Harfe özel ipuçları: karıştırılan harf, oyunda kapalı harf, boş ya da çok az cevaplı başlıklar. */
export function answerTips(letter, groups, all = {}) {
  const tips = [];
  const pair = PAIRS[letter];
  if (pair === 'Ğ') tips.push('Ğ ile kelime başlamaz, bu yüzden oyunda Ğ kapalıdır. G turunda yumuşak g ile başlayan bir cevap yazılamaz.');
  else if (pair) {
    const sample = shortest(answersOf(all[pair], 'sehir')) || shortest(answersOf(all[pair], 'isim'));
    tips.push(
      `${letter} ile ${pair} ayrı harftir.${sample ? ` ${sample} ${pair} ile başlar, ${letter} turunda sayılmaz.` : ''} Klavyende Türkçe harf yoksa dert değil: oyun harfi doğru yazılışa göre kontrol eder.`
    );
  }
  if (letter === 'J') tips.push('J oyunda varsayılan olarak kapalıdır, çünkü J ile kelime az. Ayarlardan açılır; açıldıysa bu liste çok işe yarar.');
  for (const c of MAIN) {
    const words = answersOf(groups, c.key);
    if (!words.length) tips.push(`Sözlükte ${letter} ile başlayan ${c.label.toLocaleLowerCase('tr-TR')} yok. Bu başlığı boş bırakırsan 0 alırsın, puanını doğru yazanlar paylaşır.`);
    else if (words.length <= 3) tips.push(`${letter} ile başlayan ${c.plural} çok az: ${joinAnd(words)}. Bunu bilen o başlıkta tek kalır.`);
  }
  return tips;
}

/** Süre bitmek üzereyken: her ana başlığın en kısa cevabı. */
export const quickAnswers = (groups) =>
  MAIN.map((c) => ({
    label: c.label,
    // Şehirde önce il: süre azken herkesin bildiği ad
    word: (c.key === 'sehir' && shortest(groups.sehir?.il || [])) || shortest(answersOf(groups, c.key)),
  })).filter((x) => x.word);

export function answerFaqs(letter, groups) {
  const faqs = [];
  const hayvan = answersOf(groups, 'hayvan');
  faqs.push({
    question: `${letter} ile başlayan hayvanlar nelerdir?`,
    answer: hayvan.length
      ? `${sentence(hayvan, 10)} Bu sayfada ${letter} ile başlayan ${hayvan.length} hayvan var.`
      : `Sözlükte ${letter} ile başlayan hayvan yok. Bu başlığı boş bırakan 0 alır.`,
  });
  const city = groups.sehir || {};
  const cityParts = [];
  if (city.il?.length) cityParts.push(`Türkiye’de ${letter} ile başlayan iller: ${joinAnd(city.il)}.`);
  if (city.ilce?.length) cityParts.push(`Diğer şehir ve ilçelerden: ${sentence(city.ilce, 6)}`);
  if (city.dunya?.length) cityParts.push(`Dünyadan: ${sentence(city.dunya, 6)}`);
  faqs.push({
    question: `${letter} ile başlayan şehirler hangileri?`,
    answer: cityParts.length ? cityParts.join(' ') : `Sözlükte ${letter} ile başlayan şehir yok.`,
  });
  const ulke = answersOf(groups, 'ulke');
  faqs.push({
    question: `${letter} ile başlayan ülke var mı?`,
    answer:
      ulke.length === 1
        ? `Evet, yalnız bir tane: ${ulke[0]}. Ülke başlığında ${letter} çıkınca çoğu kişi boş bırakır, ${ulke[0]} yazan tek kalır.`
        : ulke.length
          ? `Evet, ${ulke.length} tane: ${joinAnd(ulke)}.`
          : `Hayır, bu listede ${letter} ile başlayan bir ülke adı yok. Ülke başlığında ${letter} çıkarsa boş kalabilir.`,
  });
  const isim = answersOf(groups, 'isim');
  if (isim.length) {
    faqs.push({
      question: `${letter} ile başlayan isimler nelerdir?`,
      answer: `${sentence(isim, 12)} Listede ${letter} ile başlayan ${isim.length} isim var; kız ve erkek isimleri birlikte.`,
    });
  }
  return faqs;
}

// ─── Bütün harfler (cevaplar ana sayfası) ────────────────────────────────

export const HUB_TITLE = withBrand('İsim Şehir Hayvan Cevapları - Harf Harf Liste');
export const HUB_HEADING = 'İsim şehir hayvan cevapları';

export function hubDescription(all) {
  const total = ANSWER_LETTERS.reduce((n, l) => n + answerTotal(all[l] || {}), 0);
  return clampDescription(
    `İsim şehir hayvan cevapları harf harf: A’dan Z’ye isim, şehir, hayvan, bitki, eşya ve ülke listeleri. Toplam ${total.toLocaleString('tr-TR')} cevap. Harfe dokun, listeyi gör.`
  );
}

export function hubIntro(all) {
  const total = ANSWER_LETTERS.reduce((n, l) => n + answerTotal(all[l] || {}), 0);
  return [
    `İsim şehir hayvanda harf çıktı, kafan boş mu kaldı? Aşağıda ${ANSWER_LETTERS.length} harf için toplam ${total.toLocaleString('tr-TR')} cevap var. Her harfin sayfasında isim, şehir, hayvan, bitki, eşya ve ülke ayrı ayrı; meslek, yemek, ünlü, marka, renk, spor ve nehir ya da dağ da ekli.`,
    'Listeler oyunun kendi kelime sözlüğünden geliyor. Şehirler iller, Türkiye’den ilçeler ve dünyadan şehirler diye ayrıldı. Oyunu açınca da bu sözlük devrede: uydurma kelime puan almaz.',
  ];
}

/** Ana sayfa SSS: en kolay ve en zor harfler veriden hesaplanır. */
export function hubFaqs(all) {
  const ranked = ANSWER_LETTERS.map((l) => ({ l, n: answerTotal(all[l] || {}) })).sort((a, b) => b.n - a.n);
  const easy = ranked.slice(0, 3).map((x) => x.l);
  const hard = ranked.slice(-4).reverse().map((x) => x.l);
  return [
    {
      question: 'İsim şehir hayvanda en zor harfler hangileri?',
      answer: `Listemize göre en az cevabı olan harfler ${joinAnd(hard)}. Ğ ile kelime başlamadığı için oyunda Ğ kapalıdır, J de varsayılan olarak kapalı gelir.`,
    },
    {
      question: 'En kolay harf hangisi?',
      answer: `En çok cevabı olan harfler ${joinAnd(easy)}. ${easy[0]} ile başlayan ${ranked[0].n} cevap var; bu harfte farklı bir cevap bulmak kolay, aynı cevabı yazmamak zor.`,
    },
    {
      question: 'İsim şehir hayvanda hangi kategoriler var?',
      answer: 'Klasik başlıklar isim, şehir, hayvan, bitki, eşya ve ülkedir. Oyunda meslek, ünlü, yemek, renk, marka, film, spor ve nehir ya da dağ da eklenebilir; kendi başlığını da yazabilirsin.',
    },
    {
      question: 'Puanlama nasıl yapılır?',
      answer: 'Kimsenin yazmadığı cevap 10, başka biriyle aynı cevap 5 puan alır. Boş ya da yanlış bırakanın 10 puanı doğru yazanlara bölünür. Online oyunda puanı sayfa kendisi hesaplar.',
    },
  ];
}
