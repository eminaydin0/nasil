/* global process, Buffer */
/**
 * Hikâye modunun seslendirmesi: bir oyunun bir kartını Gemini'nin doğal sesiyle okur.
 *
 * Güvenlik: okunacak metni istemci göndermez. Sunucu oyunu veritabanından alır, kartı kendisi
 * kurar; `v` kart metninin özetidir ve tutmuyorsa istek reddedilir. Böylece uç nokta
 * "istediğin metni seslendir" servisine dönüşmez ve her kartın tek bir geçerli adresi olur
 * (CDN o adresi önbellekte tutar, aynı kart ikinci kez üretilmez).
 */
import { createClient } from '@supabase/supabase-js';
import { buildStorySlides, slideSpeech, speechKey } from '../../src/lib/gameStory.js';
import { clipText } from '../../src/lib/tombalaVoice.js';

const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || 'https://yjnipjcevnxrzlgfmeci.supabase.co';
// Herkese açık anon anahtar; api/feeds.js ile aynı yedek.
const SUPABASE_ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlqbmlwamNldm54cnpsZ2ZtZWNpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY5NDMyMjUsImV4cCI6MjA4MjUxOTIyNX0.tuUrVzxDlZssFm3pwhB-fSsiL8DQUErHmGeqngvQohc';

const API = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_MODELS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-2.5-flash-preview-tts'];
const STYLE = 'sıcak, samimi ve net; arkadaşına oyun anlatan biri gibi, acele etmeden';
const CALLER_STYLE = 'tombala çeken neşeli sunucu gibi; canlı, net ve yüksek sesle';
const SAMPLE_RATE = 24000;
const MAX_CHARS = 1200;

const models = () => {
  const own = process.env.GEMINI_TTS_MODEL?.trim();
  return own ? [own, ...DEFAULT_MODELS.filter((m) => m !== own)] : DEFAULT_MODELS;
};
const voiceName = () => process.env.GEMINI_TTS_VOICE?.trim() || 'Sulafat';

/** Başlıksız ham PCM'i (16 bit, tek kanal) tarayıcının çalabileceği WAV'a sarar. */
export function pcmToWav(pcm, sampleRate = SAMPLE_RATE) {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

// Yeni modeller `voice` + `speech_metadata` bekler, eskileri `prebuiltVoiceConfig`.
const bodies = (text, style) => [
  {
    contents: [{ role: 'user', parts: [{ text, speech_metadata: { style } }] }],
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { voice: voiceName() } } },
  },
  {
    contents: [{ role: 'user', parts: [{ text }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceName() } } },
    },
  },
];

async function synthesize(apiKey, text, style = STYLE) {
  let lastError = 'Ses üretilemedi';
  for (const model of models()) {
    for (const body of bodies(text, style)) {
      const res = await fetch(`${API}/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(25000),
      });
      if (res.ok) {
        const json = await res.json();
        const part = json?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
        if (part) {
          const bytes = Buffer.from(part.inlineData.data, 'base64');
          const isWav = bytes.subarray(0, 4).toString('latin1') === 'RIFF';
          const rate = Number(/rate=(\d+)/.exec(part.inlineData.mimeType || '')?.[1]) || SAMPLE_RATE;
          return isWav ? bytes : pcmToWav(bytes, rate);
        }
        lastError = 'Yanıtta ses yok';
        continue;
      }
      lastError = `${model}: ${res.status}`;
      // Kota doldu: başka gövde ya da model denemek kotayı daha da yer.
      if (res.status === 429) return { error: lastError, status: 429 };
      // 400: gövde biçimi tutmadı, diğer biçimi dene. 404: model yok, sonraki modele geç.
      if (res.status !== 400) break;
    }
  }
  return { error: lastError, status: 502 };
}

async function answer(apiKey, text, style) {
  try {
    const result = await synthesize(apiKey, text, style);
    if (Buffer.isBuffer(result)) return { status: 200, audio: result };
    console.error('[AI speak]', result.error);
    return { status: result.status, error: 'Ses şu an üretilemiyor' };
  } catch (err) {
    console.error('[AI speak]', err);
    return { status: 502, error: 'Ses şu an üretilemiyor' };
  }
}

/** clip: tombala anonsu ("n17", "p1"); yoksa slug + index + version ile hikâye kartı. */
export async function runSpeak({ slug, index, version, clip }) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return { status: 503, error: 'Seslendirme yapılandırılmamış' };
  if (clip) {
    // Yalnızca sabit 93 anons: 1-90 ve üç ödül
    const line = clipText(clip);
    return line ? answer(apiKey, line, CALLER_STYLE) : { status: 400, error: 'Geçersiz istek' };
  }
  if (!SUPABASE_ANON_KEY) return { status: 503, error: 'Veritabanı yapılandırılmamış' };
  const i = Number(index);
  if (!/^[a-z0-9-]{1,80}$/.test(String(slug || '')) || !Number.isInteger(i) || i < 0 || i > 60) {
    return { status: 400, error: 'Geçersiz istek' };
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data, error } = await supabase
    .from('games')
    .select('slug, name, players, difficulty, short_description, description, rules, tips, play_time_minutes')
    .eq('slug', slug)
    .maybeSingle();
  if (error) return { status: 502, error: 'Oyun okunamadı' };
  if (!data) return { status: 404, error: 'Oyun yok' };

  const slide = buildStorySlides({
    ...data,
    shortDescription: data.short_description,
    playTimeMinutes: data.play_time_minutes,
  })[i];
  if (!slide || slide.kind === 'end') return { status: 404, error: 'Kart yok' };

  const text = slideSpeech(slide, data.name).slice(0, MAX_CHARS);
  if (speechKey(text) !== String(version || '')) return { status: 409, error: 'Kart değişmiş' };

  return answer(apiKey, text, STYLE);
}

/** Vercel fonksiyonu ve yerel geliştirme sunucusu aynı yanıtı yazar. */
export async function sendSpeak(req, res) {
  const params = new URL(req.url, 'http://x').searchParams;
  const result = await runSpeak({ slug: params.get('slug'), index: params.get('i'), version: params.get('v'), clip: params.get('t') });
  res.statusCode = result.status;
  if (result.audio) {
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', result.audio.length);
    // Kart metni değişirse `v` de değişir; bu adresin içeriği hiç değişmez.
    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=31536000, immutable');
    res.end(result.audio);
    return;
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({ error: result.error }));
}
