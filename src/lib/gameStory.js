/** Hikâye modunun kartları: kapak, kurallar, ipuçları, kapanış. Saf fonksiyonlar. */

/** "Hazırlayın: Desteyi karın" → başlık ve metin. Başlık kısa bir etiketse ayrılır, değilse metin bütün kalır. */
export function splitLead(value) {
  const text = String(value || '').trim();
  const cut = text.indexOf(':');
  if (cut < 3 || cut > 34 || cut === text.length - 1 || /\d$/.test(text.slice(0, cut))) return { head: '', text };
  return { head: text.slice(0, cut).trim(), text: text.slice(cut + 1).trim() };
}

const firstSentence = (value) => {
  const text = String(value || '').trim();
  const end = text.search(/[.!?](\s|$)/);
  return end > 40 ? text.slice(0, end + 1) : text;
};

export function buildStorySlides(game) {
  const rules = (Array.isArray(game?.rules) ? game.rules : []).map((r) => String(r || '').trim()).filter(Boolean);
  const tips = (Array.isArray(game?.tips) ? game.tips : []).map((t) => String(t || '').trim()).filter(Boolean).slice(0, 3);
  const meta = [game?.players, game?.difficulty, game?.playTimeMinutes ? `${game.playTimeMinutes} dk` : '', `${rules.length} adım`].filter(Boolean);
  return [
    { key: 'kapak', kind: 'cover', kicker: 'Hikâye modu', text: firstSentence(game?.shortDescription || game?.description), meta },
    ...rules.map((rule, i) => ({ key: `kural-${i}`, kind: 'rule', kicker: `Adım ${i + 1} / ${rules.length}`, number: i + 1, ...splitLead(rule) })),
    ...tips.map((tip, i) => ({ key: `ipucu-${i}`, kind: 'tip', kicker: tips.length > 1 ? `İpucu ${i + 1} / ${tips.length}` : 'İpucu', ...splitLead(tip) })),
    { key: 'son', kind: 'end', kicker: 'Bitti' },
  ];
}

/** Kartın ekranda kalma süresi: okuma hızına göre, 4-14 sn. (Ses açıkken süreyi ses kaydı belirler.) */
export function slideSeconds(slide) {
  const words = `${slide.head || ''} ${slide.text || ''}`.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(14, Math.max(4, Math.round(words * 0.3) + 2));
}

/** Kartın seslendirilecek metni. Kapakta oyunun adıyla başlar. */
export function slideSpeech(slide, gameName = '') {
  const lead = slide.kind === 'cover' ? `${gameName}.` : slide.kind === 'rule' ? `${slide.number}. adım.` : slide.kind === 'tip' ? 'İpucu.' : '';
  return [lead, slide.head, slide.text].filter(Boolean).join(' ').trim();
}

/** Metnin kısa özeti: ses adresinde durur, metin değişince adres de değişir. */
export function speechKey(text) {
  let hash = 5381;
  for (const char of String(text)) hash = ((hash * 33) ^ char.codePointAt(0)) >>> 0;
  return hash.toString(36);
}

/** Kartın ses adresi; kapanış kartının sesi yoktur. */
export function speechUrl(game, slides, index) {
  const slide = slides[index];
  if (!slide || slide.kind === 'end') return null;
  const text = slideSpeech(slide, game.name).slice(0, 1200);
  return `/api/ai/speak?slug=${encodeURIComponent(game.slug)}&i=${index}&v=${speechKey(text)}`;
}

/** Hikâyenin toplam süresi, dakikaya yuvarlanmış yazı: "1 dk", "2 dk". */
export function storyMinutes(game) {
  const seconds = buildStorySlides(game).reduce((sum, slide) => sum + (slide.kind === 'end' ? 0 : slideSeconds(slide)), 0);
  return `${Math.max(1, Math.round(seconds / 60))} dk`;
}
