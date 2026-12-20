/**
 * İsim Şehir cevap sayfalarının botlara giden HTML'i ve şemaları (scripts/prerender-meta.js).
 * Metinler src/lib/ishAnswers.js'ten gelir; IshAnswersPage.jsx ile aynı içerik.
 */
import { ISH_ANSWERS } from '../data/ishAnswers.js';
import { generateBreadcrumbSchema, generateFAQSchema } from '../constants/seo.js';
import { escapeHtml } from './newsServerHtml.js';
import {
  ANSWERS_PATH,
  ANSWER_CATEGORIES,
  ANSWER_LETTERS,
  CITY_GROUPS,
  HUB_HEADING,
  HUB_TITLE,
  answerDescription,
  answerFaqs,
  answerHeading,
  answerIntro,
  answerPath,
  answerTips,
  answerTitle,
  answerTotal,
  answersOf,
  countOf,
  hubDescription,
  hubFaqs,
  hubIntro,
  quickAnswers,
} from './ishAnswers.js';

const GAME_PATH = '/araclar/isim-sehir-hayvan';
const e = escapeHtml;
const lower = (text) => text.toLocaleLowerCase('tr-TR');
const ul = (words) => `<ul>${words.map((w) => `<li>${e(w)}</li>`).join('')}</ul>`;
const faqHtml = (faqs) => `<h2>Sık sorulan sorular</h2>${faqs.map((f) => `<h3>${e(f.question)}</h3><p>${e(f.answer)}</p>`).join('')}`;
const lettersNav = () =>
  `<nav>${ANSWER_LETTERS.map((l) => `<a href="${answerPath(l)}">${e(l)} harfi</a>`).join(' · ')}</nav>`;
const playLink = `<p><a href="${GAME_PATH}">İsim şehir hayvanı arkadaşlarınla online oyna</a>: indirme yok, üyelik yok.</p>`;

const crumbs = (last) =>
  generateBreadcrumbSchema([
    { name: 'Oyun Araçları', url: '/araclar' },
    { name: 'İsim Şehir Hayvan', url: GAME_PATH },
    ...(last ? [{ name: 'Cevaplar', url: ANSWERS_PATH }, { name: last, url: null }] : [{ name: 'Cevaplar', url: null }]),
  ]);

function letterRoute(letter) {
  const groups = ISH_ANSWERS[letter] || {};
  const faqs = answerFaqs(letter, groups);
  const quick = quickAnswers(groups);
  const tips = answerTips(letter, groups, ISH_ANSWERS);
  const sections = ANSWER_CATEGORIES.map((c) => {
    const n = countOf(groups, c.key);
    if (!n && !c.main) return '';
    const head = `<h2>${e(letter)} ile başlayan ${e(c.plural)} (${n})</h2>`;
    if (!n) return `${head}<p>Sözlükte ${e(letter)} ile başlayan ${e(lower(c.label))} yok.</p>`;
    if (c.key !== 'sehir') return head + ul(answersOf(groups, c.key));
    return (
      head +
      CITY_GROUPS.filter((g) => groups.sehir[g.key]?.length)
        .map((g) => `<h3>${e(g.label)} (${groups.sehir[g.key].length})</h3>${ul(groups.sehir[g.key])}`)
        .join('')
    );
  }).join('');
  return {
    path: answerPath(letter),
    title: answerTitle(letter),
    description: answerDescription(letter, groups),
    keywords: ANSWER_CATEGORIES.slice(0, 6)
      .map((c) => `${lower(letter)} ile başlayan ${c.plural}`)
      .concat(`isim şehir hayvan ${lower(letter)} harfi`)
      .join(', '),
    structuredData: [generateFAQSchema(faqs), crumbs(`${letter} harfi`)],
    bodyHtml: [
      `<h1>${e(answerHeading(letter))}</h1>`,
      ...answerIntro(letter, groups).map((p) => `<p>${e(p)}</p>`),
      quick.length ? `<h2>Süre bitiyorsa: en kısa cevaplar</h2><ul>${quick.map((q) => `<li>${e(q.label)}: ${e(q.word)}</li>`).join('')}</ul>` : '',
      tips.length ? `<ul>${tips.map((t) => `<li>${e(t)}</li>`).join('')}</ul>` : '',
      sections,
      playLink,
      faqHtml(faqs),
      `<p><a href="${ANSWERS_PATH}">Bütün harfler</a></p>`,
      lettersNav(),
    ].join(''),
  };
}

function hubRoute() {
  const faqs = hubFaqs(ISH_ANSWERS);
  return {
    path: ANSWERS_PATH,
    title: HUB_TITLE,
    description: hubDescription(ISH_ANSWERS),
    keywords:
      'isim şehir hayvan cevapları, isim şehir hayvan kelimeleri, harf harf isim şehir hayvan, isim şehir hayvan listesi, ile başlayan hayvanlar, ile başlayan şehirler',
    structuredData: [generateFAQSchema(faqs), crumbs(null)],
    bodyHtml: [
      `<h1>${e(HUB_HEADING)}</h1>`,
      ...hubIntro(ISH_ANSWERS).map((p) => `<p>${e(p)}</p>`),
      `<ul>${ANSWER_LETTERS.map((l) => `<li><a href="${answerPath(l)}">${e(l)} ile başlayan isim, şehir, hayvan</a> (${answerTotal(ISH_ANSWERS[l] || {})} cevap)</li>`).join('')}</ul>`,
      playLink,
      faqHtml(faqs),
    ].join(''),
  };
}

/** Prerender rotaları: cevaplar ana sayfası + her harf. */
export const getIshAnswerRoutes = () => [hubRoute(), ...ANSWER_LETTERS.map(letterRoute)];
