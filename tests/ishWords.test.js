import test from 'node:test';
import assert from 'node:assert/strict';
import {
  categoryKey,
  foldWord,
  gibberishReason,
  letterMatches,
  matchKey,
  normalizeWord,
  startingLetter,
} from '../supabase/functions/_shared/wordRules.js';
import { AiError, parseAiResponse, validateBatch } from '../supabase/functions/_shared/wordEngine.js';
import { answerState, closeRound, nextLetter, roundScores, sanitizeTable, seat, submit, judgeAnswer } from '../src/lib/ishGame.js';
import { checkKey, serverKey, toCheck } from '../src/lib/ishWords.js';

// ─── Normalizasyon ───

test('Emin = emın = EMİN = EMIN; İstanbul = istanbul; Kedi = KEDİ; Eşya = eşya', () => {
  assert.equal(foldWord('Emin'), foldWord('emın'));
  assert.equal(foldWord('EMİN'), foldWord('EMIN'));
  assert.equal(foldWord('Emin'), 'emin');
  assert.equal(foldWord('İstanbul'), foldWord('istanbul'));
  assert.equal(foldWord('ISTANBUL'), 'istanbul');
  assert.equal(foldWord('Kedi'), foldWord('KEDİ'));
  assert.equal(normalizeWord('Eşya'), normalizeWord('eşya'));
  assert.equal(normalizeWord('EŞYA'), 'eşya');
});

test('noktalama, boşluk ve Unicode farkları temizlenir, Türkçe harfler korunur', () => {
  assert.equal(normalizeWord("  İstanbul'a.  "), 'istanbula');
  assert.equal(normalizeWord('Kahraman-maraş'), 'kahramanmaraş');
  assert.equal(normalizeWord('Ali   Veli'), 'aliveli');
  assert.equal(normalizeWord('Kâğıt'), 'kağıt');
  // Ayrık yazılmış (NFD) ş ve ö, birleşik hâliyle aynı
  assert.equal(normalizeWord('s\u0327eker'), 'şeker');
  assert.equal(normalizeWord('Ko\u0308pek'), 'köpek');
  // Türkçe olmayan küçültme: İ → i + U+0307
  assert.equal(normalizeWord('i\u0307stanbul'), 'istanbul');
  assert.equal(foldWord('Köpek'), foldWord('KOPEK'));
  assert.equal(foldWord('Wrocław'), foldWord('Wroclaw'));
  assert.equal(normalizeWord('Łódź'), 'lodz');
});

test('ilk harf Türkçe kurala göre: İ / I ayrı, Ç / C ayrı', () => {
  assert.equal(startingLetter('istanbul'), 'İ');
  assert.equal(startingLetter('ırmak'), 'I');
  assert.equal(startingLetter('Çeşme'), 'Ç');
  assert.ok(letterMatches('IZMIR', 'İ'), 'Türkçe klavyesi olmayan oyuncu cezalandırılmaz');
  assert.ok(letterMatches('Cesme', 'Ç'));
  assert.ok(!letterMatches('Ankara', 'E'));
});

test('kategori adları sözlük anahtarına iner', () => {
  assert.equal(categoryKey('Şehir'), 'sehir');
  assert.equal(categoryKey('ŞEHİR'), 'sehir');
  assert.equal(categoryKey('Eşya'), 'esya');
  assert.equal(categoryKey('Ülke'), 'ulke');
  assert.equal(categoryKey('Nehir / Dağ'), 'nehir-dag');
  assert.equal(categoryKey('Çizgi Film'), 'cizgi-film');
  assert.equal(matchKey('nehir-dag', 'Ağrı Dağı'), matchKey('nehir-dag', 'agri'));
  assert.equal(matchKey('nehir-dag', 'Fırat Nehri'), 'firat');
  assert.equal(matchKey('isim', 'Dağı'), 'dagi');
});

test('anlamsız yazılar elenir, gerçek kelimeler elenmez', () => {
  for (const junk of ['Epldlljs', 'asdfgh', 'kkkkedi', 'Brrrtt', 'E', 'x7', 'qwerty']) assert.ok(gibberishReason(junk), junk);
  for (const word of ['Eşek', 'Köpek', 'Strateji', 'Schweppes', 'Ispanak', 'Elma', 'Zürafa', 'Kangal Köpeği', 'İstanbul', 'Johnny Depp', 'Meryl Streep', 'Nietzsche', 'Innsbruck', 'Gdansk', 'Arnold Schwarzenegger', 'Formula 1', 'Colorado Springs', 'Bryansk', 'Kyzyl', 'Wrocław', 'Shymkent', 'Liberty', 'Wertheim', 'Barrett Town'])
    assert.equal(gibberishReason(word), null, word);
});

// ─── Doğrulama motoru (sahte sözlük + sahte Gemini) ───

const DICT = [
  ['hayvan', 'Eşek', 'E'],
  ['hayvan', 'Köpek', 'K'],
  ['esya', 'Kalem', 'K'],
  ['sehir', 'Ankara', 'A'],
  ['sehir', 'Isparta', 'I'],
  ['sehir', 'İzmir', 'İ'],
  ['sehir', 'İstanbul', 'İ'],
  ['isim', 'Emin', 'E'],
  ['nehir-dag', 'Ağrı Dağı', 'A'],
].map(([category, word, letter]) => ({ category, word, folded_word: matchKey(category, word), starting_letter: letter }));

/** AI'ın bildiği "gerçek" dünya: kategori|katlanmış → [geçerli mi, güven, doğru yazılış] */
const WORLD = {
  'hayvan|ekidna': [true, 0.95, 'Ekidna'],
  'sehir|kalem': [false, 0.97, 'Kalem'],
  'hayvan|ejderha': [false, 0.55, 'Ejderha'],
  'bitki|egrelti': [true, 0.92, 'Eğrelti'],
};

function fakeDeps({ ai = 'ok', aiDelay = 0, aiThrows = null } = {}) {
  const suggestions = new Map();
  const calls = { ai: 0, failed: [], background: [] };
  const deps = {
    calls,
    suggestions,
    async lookupDictionary(folded) {
      return DICT.filter((r) => folded.includes(r.folded_word));
    },
    async lookupSuggestions(items) {
      return items.map((i) => suggestions.get(i.key)).filter(Boolean);
    },
    async queue(items, claim) {
      const claimed = new Set();
      for (const i of items) {
        const row = suggestions.get(i.key) || { category: i.category, folded_word: i.folded, word: i.answer, validation_status: 'pending', ai_verdict: null };
        suggestions.set(i.key, row);
        if (claim && !row.ai_verdict && !row.claimed) {
          row.claimed = true;
          claimed.add(i.key);
        }
      }
      return claimed;
    },
    async aiStatus() {
      return ai;
    },
    async runAi(prompt) {
      calls.ai += 1;
      if (aiThrows) throw aiThrows;
      if (aiDelay) await new Promise((r) => setTimeout(r, aiDelay));
      const rows = JSON.parse(prompt.slice(prompt.lastIndexOf('\n') + 1));
      const out = rows.map((row) => {
        const known = WORLD[`${categoryKey(row.kategori)}|${foldWord(row.cevap)}`];
        return known
          ? { id: row.id, valid: known[0], confidence: known[1], reason: known[0] ? 'Gerçek' : 'Uymuyor', canonical: known[2] }
          : { id: row.id, valid: false, confidence: 0.9, reason: 'Böyle bir şey yok', canonical: row.cevap };
      });
      return { text: JSON.stringify(out), model: 'sahte-model' };
    },
    async saveAi(rows) {
      for (const row of rows) {
        const key = `${row.category}|${row.folded_word}`;
        suggestions.set(key, { ...suggestions.get(key), ...row, claimed: false });
      }
    },
    async aiFailed(error) {
      calls.failed.push(error.kind);
    },
    waitUntil(promise) {
      calls.background.push(promise);
    },
  };
  return deps;
}

const one = async (deps, letter, category, answer, opts) => (await validateBatch({ letter, items: [{ category, answer }] }, deps, opts)).results[0];

test('sözlükteki kelime anında geçerli, AI çağrılmaz', async () => {
  const deps = fakeDeps();
  const r = await one(deps, 'K', 'Hayvan', 'köpek');
  assert.equal(r.status, 'valid');
  assert.equal(r.source, 'dictionary');
  assert.equal((await one(deps, 'E', 'Hayvan', 'EŞEK')).status, 'valid');
  assert.equal(deps.calls.ai, 0);
});

test('Hayvan / E / Epldlljs geçersiz ve AI kotası harcanmaz', async () => {
  const deps = fakeDeps();
  const r = await one(deps, 'E', 'Hayvan', 'Epldlljs');
  assert.equal(r.status, 'invalid');
  assert.equal(r.source, 'rule');
  assert.equal(deps.calls.ai, 0);
});

test('E harfinde Ankara geçersiz; İ turunda Isparta geçersiz, IZMIR geçerli', async () => {
  const deps = fakeDeps();
  assert.equal((await one(deps, 'E', 'Şehir', 'Ankara')).status, 'invalid');
  const isparta = await one(deps, 'İ', 'Şehir', 'Isparta');
  assert.equal(isparta.status, 'invalid');
  assert.match(isparta.reason, /harfiyle/);
  assert.equal((await one(deps, 'İ', 'Şehir', 'IZMIR')).status, 'valid');
  assert.equal((await one(deps, 'A', 'Nehir / Dağ', 'Ağrı')).status, 'valid');
});

test('Şehir kategorisinde Kalem geçersiz (AI), ikinci seferde cache kullanılır', async () => {
  const deps = fakeDeps();
  const first = await one(deps, 'K', 'Şehir', 'Kalem');
  assert.equal(first.status, 'invalid');
  assert.equal(first.source, 'ai');
  const again = await one(deps, 'K', 'şehir', 'KALEM');
  assert.equal(again.status, 'invalid');
  assert.equal(again.source, 'cache');
  assert.equal(deps.calls.ai, 1, 'reddedilen kelime bir daha AI\'a gitmez');
});

test('sözlükte olmayan gerçek kelime Gemini\'ye gider, sonra cache\'ten gelir', async () => {
  const deps = fakeDeps();
  const first = await one(deps, 'E', 'Hayvan', 'ekidna');
  assert.equal(first.status, 'valid');
  assert.equal(first.source, 'ai');
  assert.equal(deps.suggestions.get('hayvan|ekidna').validation_status, 'pending', 'yönetici onayına düşer');
  const second = await one(deps, 'E', 'Hayvan', 'Ekidna');
  assert.equal(second.status, 'valid');
  assert.equal(second.source, 'cache');
  assert.equal(deps.calls.ai, 1);
});

test('aynı istekte birden çok bilinmeyen kelime tek AI çağrısıyla sorulur, tekrarlar teke iner', async () => {
  const deps = fakeDeps();
  const out = await validateBatch(
    {
      letter: 'E',
      items: [
        { category: 'Hayvan', answer: 'Ekidna' },
        { category: 'Hayvan', answer: 'EKİDNA' },
        { category: 'Bitki', answer: 'Egrelti' },
        { category: 'Hayvan', answer: 'Eşek' },
      ],
    },
    deps
  );
  assert.equal(out.results.length, 3);
  assert.equal(deps.calls.ai, 1);
  const egrelti = out.results.find((r) => r.category === 'bitki');
  assert.equal(egrelti.status, 'valid');
  assert.equal(egrelti.canonical, 'Eğrelti');
});

test('AI emin değilse geçerli sayılmaz, hakeme kalır', async () => {
  const deps = fakeDeps();
  const r = await one(deps, 'E', 'Hayvan', 'Ejderha');
  assert.equal(r.status, 'review');
  assert.equal(deps.suggestions.get('hayvan|ejderha').ai_verdict, 'uncertain');
  assert.equal((await one(deps, 'E', 'Hayvan', 'Ejderha')).status, 'review');
  assert.equal(deps.calls.ai, 1);
});

test('Gemini kotası dolunca oyun sürer: sözlük çalışır, bilinmeyenler hakeme kalır', async () => {
  const deps = fakeDeps({ aiThrows: new AiError('quota', '429') });
  const r = await one(deps, 'E', 'Hayvan', 'Ekidna');
  assert.equal(r.status, 'review');
  assert.deepEqual(deps.calls.failed, ['quota']);
  assert.equal(deps.suggestions.get('hayvan|ekidna').ai_verdict, null, 'kuyrukta kalır, sonra tekrar denenir');

  const cooled = fakeDeps({ ai: 'cooldown' });
  const out = await validateBatch({ letter: 'E', items: [{ category: 'Hayvan', answer: 'Eşek' }, { category: 'Hayvan', answer: 'Ekidna' }] }, cooled);
  assert.deepEqual(out.results.map((x) => x.status), ['valid', 'review']);
  assert.equal(cooled.calls.ai, 0);
  assert.equal(out.ai, 'cooldown');
});

test('Gemini yavaşsa oyuncu beklemez: "checking" döner, iş arka planda biter', async () => {
  const deps = fakeDeps({ aiDelay: 60 });
  const r = await one(deps, 'E', 'Hayvan', 'Ekidna', { aiWaitMs: 5 });
  assert.equal(r.status, 'checking');
  assert.equal(deps.calls.background.length, 1);
  await deps.calls.background[0];
  assert.equal((await one(deps, 'E', 'Hayvan', 'Ekidna')).status, 'valid');
  assert.equal(deps.calls.ai, 1);
});

test('aynı kelimeyi başka masa kontrol ediyorsa ikinci kez AI\'a gönderilmez', async () => {
  const deps = fakeDeps({ aiDelay: 40 });
  const [a, b] = await Promise.all([one(deps, 'E', 'Hayvan', 'Ekidna'), one(deps, 'E', 'Hayvan', 'ekidna')]);
  assert.deepEqual([a.status, b.status].sort(), ['checking', 'valid']);
  assert.equal(deps.calls.ai, 1);
});

test('yöneticinin reddettiği kelime AI\'a gitmeden geçersiz', async () => {
  const deps = fakeDeps();
  deps.suggestions.set('hayvan|ekidna', { category: 'hayvan', folded_word: 'ekidna', word: 'Ekidna', validation_status: 'rejected', decided_by: 'admin' });
  const r = await one(deps, 'E', 'Hayvan', 'Ekidna');
  assert.equal(r.status, 'invalid');
  assert.equal(r.source, 'admin');
  assert.equal(deps.calls.ai, 0);
});

test('AI başka bir kelimeye kayarsa doğru yazılışı alınmaz ve karar hakeme kalır', () => {
  const items = [{ category: 'hayvan', answer: 'Ekidna', letter: 'E' }];
  const [v] = parseAiResponse(JSON.stringify([{ id: 0, valid: true, confidence: 0.99, reason: 'x', canonical: 'Kirpi' }]), items);
  assert.equal(v.canonical, 'Ekidna');
  assert.ok(v.confidence <= 0.5);
  const [lower] = parseAiResponse(JSON.stringify([{ id: 0, valid: true, confidence: 1, reason: 'x', canonical: 'ekidna' }]), items);
  assert.equal(lower.canonical, 'Ekidna', 'sözlüğe küçük harfle girmesin');
  const [dotted] = parseAiResponse(JSON.stringify([{ id: 0, valid: true, confidence: 1, reason: 'x', canonical: 'istanbul' }]), [{ category: 'sehir', answer: 'istanbul', letter: 'İ' }]);
  assert.equal(dotted.canonical, 'İstanbul');
  const [broken] = parseAiResponse('bozuk yanıt', items);
  assert.equal(broken.valid, null);
});

// ─── Masa: karşılaştırma ve puan ───

function table(letter = 'E', categories = ['İsim', 'Hayvan']) {
  let t = sanitizeTable({ categories }, 'a');
  t = seat(seat(t, { id: 'b', name: 'Ece', kind: 'remote' }), { id: 'c', name: 'Can', kind: 'remote' });
  return { ...nextLetter(t, 1000), letter, phase: 'check' };
}

const withChecks = (t, list) => ({
  ...t,
  checks: Object.fromEntries(list.map(([c, answer, status, canonical]) => [checkKey(c, answer), toCheck({ status, answer, canonical, reason: '' })])),
});

test('Emin / emın aynı cevap sayılır (5) + boşun payı', () => {
  let t = submit(submit(table(), 'a', ['Emin', '']), 'b', ['emın', '']);
  t = withChecks(t, [[0, 'Emin', 'valid']]);
  assert.equal(checkKey(0, 'Emin'), checkKey(0, 'emın'));
  const s = roundScores(t);
  assert.deepEqual([s.a.points[0], s.b.points[0]], [10, 10]);
});

test('Kedi / Köpek farklı cevap: 10\'ar + boşun 10\'u bölünür', () => {
  let t = submit(submit(table('K', ['Hayvan']), 'a', ['Kedi']), 'b', ['KÖPEK']);
  t = withChecks(t, [[0, 'Kedi', 'valid'], [0, 'Köpek', 'valid']]);
  const s = roundScores(t);
  assert.deepEqual([s.a.total, s.b.total, s.c.total], [15, 15, 0]);
});

test('geçersiz cevap puan almaz, karşılaştırmaya girmez, 10\'u doğru yazana gider', () => {
  let t = submit(submit(table('E', ['Hayvan']), 'a', ['Eşek']), 'b', ['Epldlljs']);
  t = submit(t, 'c', ['Epldlljs']);
  t = withChecks(t, [[0, 'Eşek', 'valid'], [0, 'Epldlljs', 'invalid']]);
  const s = roundScores(t);
  assert.deepEqual([s.a.total, s.b.total, s.c.total], [30, 0, 0]);
});

test('farklı yazılan aynı kelime doğru yazılışla karşılaştırılır (Fırat / Fırat Nehri)', () => {
  let t = submit(submit(table('F', ['Nehir / Dağ']), 'a', ['Fırat']), 'b', ['Fırat Nehri']);
  t = withChecks(t, [[0, 'Fırat', 'valid'], [0, 'Fırat Nehri', 'valid', 'Fırat']]);
  assert.equal(serverKey('Nehir / Dağ', 'Fırat'), serverKey('Nehir / Dağ', 'Fırat Nehri'));
  const s = roundScores(t);
  assert.deepEqual([s.a.total, s.b.total], [10, 10]);
  // Sunucu ikisini tek sonuçta döndürür (doğru yazılış "Fırat"); her oyuncunun kaydı kendi cevabına göre kurulur
  const shared = { status: 'valid', canonical: 'Fırat', reason: '' };
  const both = { ...t, checks: { [checkKey(0, 'Fırat')]: toCheck({ ...shared, answer: 'Fırat' }), [checkKey(0, 'Fırat Nehri')]: toCheck({ ...shared, answer: 'Fırat Nehri' }) } };
  assert.deepEqual([roundScores(both).a.total, roundScores(both).b.total], [10, 10]);
});

test('belirsiz cevap varsayılan 0; hakem kabul edince sayılır, geçerliyi silebilir', () => {
  let t = submit(submit(table('E', ['Hayvan']), 'a', ['Ejderha']), 'b', ['Eşek']);
  t = withChecks(t, [[0, 'Ejderha', 'review'], [0, 'Eşek', 'valid']]);
  assert.equal(roundScores(t).a.total, 0);
  t = judgeAnswer(t, 'a', 0, true);
  assert.equal(answerState(t, 'a', 0).manual, true);
  assert.equal(roundScores(t).a.total, 15);
  t = judgeAnswer(t, 'b', 0, false);
  assert.equal(roundScores(t).b.total, 0);
  assert.deepEqual(judgeAnswer(t, 'b', 0, false), t, 'aynı karar bir şey değiştirmez');
  t = judgeAnswer(judgeAnswer(t, 'a', 0, false), 'b', 0, true);
  assert.equal(answerState(t, 'b', 0).manual, false, 'otomatik kararla aynıysa hakem işareti kalkar');
  assert.deepEqual([roundScores(t).a.total, roundScores(t).b.total], [0, 30]);
});

test('kontrol edilmeyen cevap (sunucuya ulaşılamadı) eski kurala döner: harfe uyan sayılır', () => {
  const t = submit(submit(table('E', ['Hayvan']), 'a', ['Eşek']), 'b', ['Ankara']);
  const s = roundScores(t);
  assert.deepEqual([s.a.total, s.b.total], [30, 0]);
});

// ─── Kuraline kuralı: aynıların kaybettiği 5'ler farklı yazana, boşun 10'u yazanlara ───

const cities = (list) => {
  // Sunucu kararı gibi: A ile başlayan geçerli, diğerleri geçersiz
  const valid = [...new Set(list.filter(Boolean))].map((w) => [0, w, w.startsWith('A') ? 'valid' : 'invalid']);
  let t = table('A', ['Şehir']);
  ['a', 'b', 'c'].forEach((id, i) => {
    t = submit(t, id, [list[i] || '']);
  });
  const s = roundScores(withChecks(t, valid));
  return [s.a.total, s.b.total, s.c.total];
};

test('kural: iki kişi aynı, biri farklı → aynılar 5, farklı yazan 10 + 5 + 5', () => {
  assert.deepEqual(cities(['Ankara', 'Ankara', 'Adana']), [5, 5, 20]);
});

test('kural: tek kişi yazdı → kendi 10\'u + iki boşun 10\'u', () => {
  assert.deepEqual(cities(['Ankara', '', '']), [30, 0, 0]);
});

test('kural: boşun 10\'u doğru yazanlara eşit bölünür', () => {
  assert.deepEqual(cities(['Ankara', 'Adana', '']), [15, 15, 0]);
  assert.deepEqual(cities(['Ankara', 'Ankara', '']), [10, 10, 0]);
});

test('kural: herkes aynıysa herkes 5, kimse yazmadıysa herkes 0', () => {
  assert.deepEqual(cities(['Ankara', 'Ankara', 'Ankara']), [5, 5, 5]);
  assert.deepEqual(cities(['', '', '']), [0, 0, 0]);
});

test('kural: yanlış harfle yazan boş sayılır, puanı doğru yazana gider', () => {
  assert.deepEqual(cities(['Ankara', 'Bursa', '']), [30, 0, 0]);
});

test('eş zamanlı oyuncular: cevapların geliş sırası puanı değiştirmez', () => {
  const answers = [['a', ['Emin', 'Eşek']], ['b', ['EMİN', 'Ekidna']], ['c', ['Elif', 'eşek']]];
  const checks = [[0, 'Emin', 'valid'], [0, 'Elif', 'valid'], [1, 'Eşek', 'valid'], [1, 'Ekidna', 'valid']];
  const orders = [[0, 1, 2], [2, 1, 0], [1, 2, 0]];
  const results = orders.map((order) => {
    let t = table();
    for (const i of order) t = submit(t, answers[i][0], answers[i][1]);
    return roundScores(withChecks(t, checks));
  });
  for (const r of results) assert.deepEqual(r, results[0]);
  assert.deepEqual([results[0].a.total, results[0].b.total, results[0].c.total], [10, 25, 25]);
});

test('tur kapanınca kararlar temizlenir, kayıttan bozuk karar gelmez', () => {
  let t = withChecks(submit(table(), 'a', ['Emin', 'Eşek']), [[0, 'Emin', 'valid']]);
  t = closeRound(t);
  assert.deepEqual(t.checks, {});
  assert.deepEqual(t.accepted, []);
  const dirty = sanitizeTable({ ...t, checks: { x: { s: 'hack' }, '0|emin': { s: 'valid', r: 'ok' } }, accepted: ['a:0', 5] }, 'a');
  assert.deepEqual(Object.keys(dirty.checks), ['0|emin']);
  assert.deepEqual(dirty.accepted, ['a:0']);
});

test('kelime kontrolü sürerken verilen hakem kararını sonradan gelen sonuç ezmez', () => {
  let t = submit(table('E', ['Hayvan']), 'a', ['Eşek']);
  t = judgeAnswer(withChecks(t, [[0, 'Eşek', 'checking']]), 'a', 0, false);
  t = withChecks(t, [[0, 'Eşek', 'valid']]);
  assert.equal(answerState(t, 'a', 0).counts, false);
});
