import test from 'node:test';
import assert from 'node:assert/strict';
import { fold, searchItems } from '../src/lib/siteSearch.js';
import { buildStorySlides, slideSeconds, slideSpeech, speechKey, speechUrl, splitLead, storyMinutes } from '../src/lib/gameStory.js';
import { pcmToWav } from '../server/ai/speak.js';

const items = ['Pişti', 'Eşli Batak', 'İhaleli Batak', '101 Okey', 'Düz Okey', 'İsim Şehir Hayvan', 'Kızma Birader', 'Tombala'].map((title) => ({ title, extra: title.includes('Batak') ? 'kağıt oyunları' : '' }));
const find = (q) => searchItems(items, q).map((item) => item.title);

test('arama: Türkçe harf ve büyük-küçük fark etmez', () => {
  assert.equal(fold('İŞÇİ Ağı'), 'isci agi');
  assert.deepEqual(find('pisti'), ['Pişti']);
  assert.deepEqual(find('PİŞ'), ['Pişti']);
  assert.equal(find('isim sehir')[0], 'İsim Şehir Hayvan');
});

test('arama: başta tutan önce gelir, her kelime tutmalıdır', () => {
  assert.deepEqual(find('batak'), ['Eşli Batak', 'İhaleli Batak']);
  assert.deepEqual(find('batak ihale'), ['İhaleli Batak']);
  assert.deepEqual(find('okey 101'), ['101 Okey']);
  assert.deepEqual(find('satranç'), []);
  assert.deepEqual(find('   '), []);
});

test('arama: tek harf hatası bağışlanır, açıklamadan da bulur', () => {
  assert.deepEqual(find('tonbala'), ['Tombala']);
  assert.deepEqual(find('kizma brader'), ['Kızma Birader']);
  assert.deepEqual(find('kağıt'), ['Eşli Batak', 'İhaleli Batak']);
});

test('hikâye: kapak, kurallar, en çok 3 ipucu, kapanış', () => {
  const game = { name: 'Pişti', players: '2-4 kişi', difficulty: 'Kolay', shortDescription: 'Yerdeki kartları eşleyip puan toplanan klasik bir oyundur. İkinci cümle.', rules: ['Hazırlayın: Desteyi karın.', 'Sıra ile kart atın.', 'Hesaplayın: Puanları toplayın (Karo 10 = 3p).'], tips: ['a', 'b', 'c', 'd'] };
  const slides = buildStorySlides(game);
  assert.deepEqual(slides.map((s) => s.kind), ['cover', 'rule', 'rule', 'rule', 'tip', 'tip', 'tip', 'end']);
  assert.equal(slides[0].text, 'Yerdeki kartları eşleyip puan toplanan klasik bir oyundur.');
  assert.deepEqual(slides[0].meta, ['2-4 kişi', 'Kolay', '3 adım']);
  assert.equal(slides[1].head, 'Hazırlayın');
  assert.equal(slides[2].head, '');
  assert.equal(new Set(slides.map((s) => s.key)).size, slides.length);
  assert.ok(slides.every((s) => s.kind === 'end' || (slideSeconds(s) >= 4 && slideSeconds(s) <= 14)));
  assert.match(storyMinutes(game), /^\d+ dk$/);
  assert.equal(buildStorySlides({}).length, 2);
});

test('hikâye: başlık yalnız kısa etiketse ayrılır', () => {
  assert.deepEqual(splitLead('Pişti yapın: Tek karta aynısını atın.'), { head: 'Pişti yapın', text: 'Tek karta aynısını atın.' });
  assert.equal(splitLead('Saat 10:30 olunca oyun biter.').head, '');
  assert.equal(splitLead('Bu çok uzun bir giriş cümlesidir ve etiket sayılmaz: devamı').head, '');
});

test('ne oynasak: oyuncu sayısı yazıları aralığa çevrilir', async () => {
  const { playerRange, findGames, fitsPeople } = await import('../src/lib/gameFinder.js');
  assert.deepEqual(playerRange('2-4 kişi'), [2, 4]);
  assert.deepEqual(playerRange('1–4 oyuncu (co-op)'), [1, 4]);
  assert.deepEqual(playerRange('3+ kişi'), [3, 99]);
  assert.deepEqual(playerRange('2 + kişi'), [2, 99]);
  assert.deepEqual(playerRange('4 kişi'), [4, 4]);
  assert.deepEqual(playerRange('5v5 çevrimiçi'), [2, 10]);
  assert.deepEqual(playerRange('Tek oyunculu'), [1, 1]);
  assert.deepEqual(playerRange('Tek oyunculu + Convoy (8 kişiye kadar)'), [1, 8]);
  assert.deepEqual(playerRange('100 oyuncu battle royale'), [1, 100]);
  assert.deepEqual(playerRange(''), [1, 99]);
  const games = [
    { name: 'Batak', category: 'Kağıt Oyunları', players: '4 kişi' },
    { name: 'Pişti', category: 'Kağıt Oyunları', players: '2-4 kişi' },
    { name: 'Tavla', category: 'Masa Oyunları', players: '2 kişi' },
    { name: 'Saklambaç', category: 'Geleneksel Oyunlar', players: '3+ kişi' },
  ];
  assert.deepEqual(findGames(games, { people: 2, kit: 'deste' }).map((g) => g.name), ['Pişti']);
  assert.deepEqual(findGames(games, { people: 4, kit: 'deste' }).map((g) => g.name), ['Batak', 'Pişti']);
  assert.deepEqual(findGames(games, { people: 2, kit: null }).map((g) => g.name), ['Pişti', 'Tavla']);
  assert.deepEqual(findGames(games, { people: 12, kit: 'hic' }).map((g) => g.name), ['Saklambaç']);
  assert.equal(fitsPeople(games[0], 3), false);
});

test('ses adresi kart metnine bağlıdır, kapanış kartının sesi yoktur', () => {
  const game = { slug: 'pisti', name: 'Pişti', shortDescription: 'Kısa bir kart oyunu.', rules: ['Dağıt: Dörder kart ver', 'Oyna', 'Say'], tips: [] };
  const slides = buildStorySlides(game);
  assert.equal(slideSpeech(slides[0], 'Pişti'), 'Pişti. Kısa bir kart oyunu.');
  assert.equal(slideSpeech(slides[1]), '1. adım. Dağıt Dörder kart ver');
  const url = speechUrl(game, slides, 1);
  assert.match(url, /^\/api\/ai\/speak\?slug=pisti&i=1&v=[a-z0-9]+$/);
  assert.equal(speechUrl(game, slides, slides.length - 1), null);
  const changed = buildStorySlides({ ...game, rules: ['Dağıt: Altışar kart ver', 'Oyna', 'Say'] });
  assert.notEqual(speechUrl(game, changed, 1), url);
  assert.equal(speechKey('a'), speechKey('a'));
});

test('ham ses WAV başlığıyla sarılır', () => {
  const wav = pcmToWav(Buffer.alloc(4800));
  assert.equal(wav.subarray(0, 4).toString(), 'RIFF');
  assert.equal(wav.readUInt32LE(24), 24000);
  assert.equal(wav.length, 4844);
});

test('zar: üstteki yüz doğru okunur, karşılıklı yüzler 7 eder', async () => {
  const { FACES, layoutFor, topFace, uprightFor } = await import('../src/components/tools/three/diceMath.js');
  for (let i = 0; i < 6; i += 2) assert.equal(FACES[i] + FACES[i + 1], 7);
  for (const value of [1, 2, 3, 4, 5, 6]) {
    for (const yaw of [0, 0.7, 2.4]) {
      const [x, y, z, w] = uprightFor(value, yaw);
      const face = topFace({ x, y, z, w });
      assert.equal(face.value, value);
      assert.ok(face.flat > 0.999);
    }
  }
  // 45° yatmış zar "düz" sayılmaz
  assert.ok(topFace({ x: Math.sin(Math.PI / 8), y: 0, z: 0, w: Math.cos(Math.PI / 8) }).flat < 0.94);
  const phone = layoutFor(0.9, 32);
  const desk = layoutFor(2, 32);
  assert.ok(phone.half.w < desk.half.w && phone.half.w >= 2.3);
});

test('tombala anonsları: sayılar yazıyla, yalnızca 93 geçerli kayıt', async () => {
  const { allClips, clipText, clipUrl, numberWords } = await import('../src/lib/tombalaVoice.js');
  assert.equal(numberWords(7), 'yedi');
  assert.equal(numberWords(10), 'on');
  assert.equal(numberWords(17), 'on yedi');
  assert.equal(numberWords(90), 'doksan');
  assert.equal(clipText('n66'), 'Altmış altı.');
  assert.equal(clipText('n8'), 'Sekiz.');
  assert.equal(clipText('p3'), 'Tombala!');
  for (const bad of ['n0', 'n91', 'n007', 'p4', 'merhaba', '', null]) assert.equal(clipText(bad), null);
  assert.equal(allClips().length, 93);
  assert.ok(allClips().every((key) => clipText(key)));
  assert.match(clipUrl('n5'), /^\/api\/ai\/speak\?t=n5&v=\d+$/);
});

test('çark: okun altındaki dilim, çiviler ve duruş', async () => {
  const { TAU, pegCount, sliceAt, stepWheel } = await import('../src/components/tools/three/wheelMath.js');
  assert.equal(sliceAt(0, 4), 0);
  // Çark saat yönünde çeyrek tur dönünce tepeye son dilim gelir
  assert.equal(sliceAt(TAU / 4 - 0.01, 4), 3);
  assert.equal(sliceAt(-TAU / 4 - 0.01, 4), 1);
  assert.equal(sliceAt(TAU * 3, 6), 0);
  assert.equal(pegCount(2), 12);
  assert.equal(pegCount(8), 16);
  assert.equal(pegCount(24), 24);
  assert.equal(pegCount(1), 0);
  // Her hızda çark sonunda durur ve durduğu yer geçerli bir dilimdir
  for (const start of [16, 22.5, -19, 3.3]) {
    let state = { angle: 0.3, speed: start };
    let steps = 0;
    while (state.speed !== 0 && steps < 20000) {
      state = stepWheel(state, 1 / 240, 12);
      steps += 1;
    }
    assert.equal(state.speed, 0);
    assert.ok(steps > 200 && steps < 20000);
    const index = sliceAt(state.angle, 6);
    assert.ok(index >= 0 && index < 6);
  }
});
