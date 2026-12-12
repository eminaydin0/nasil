import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, X } from 'lucide-react';

const RATES = [1, 1.25, 1.5, 2];
const MAX_CHUNK = 220;
const CHARS_PER_SEC = 14.5; // Türkçe konuşma için yaklaşık hız (1x)
const BAR_COUNT = 48;
const MINI_BAR_COUNT = 36;
const ACTIVE_CLASS = 'news-tts-active';

function supportsSpeech() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

/** Uzun metni cümle sınırlarından ~220 karakterlik parçalara böler (Chrome uzun cümlede keser) */
function splitSentences(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?…]+[.!?…]+["'”’)]*\s*|[^.!?…]+$/g) || [clean];
  const chunks = [];
  let current = '';
  for (const sentence of sentences) {
    const s = sentence.trim();
    if (!s) continue;
    if (`${current} ${s}`.trim().length <= MAX_CHUNK) {
      current = `${current} ${s}`.trim();
      continue;
    }
    if (current) chunks.push(current);
    if (s.length <= MAX_CHUNK) {
      current = s;
      continue;
    }
    current = '';
    for (const part of s.split(/(?<=[,;:])\s+/)) {
      if (`${current} ${part}`.trim().length > MAX_CHUNK && current) {
        chunks.push(current);
        current = part;
      } else {
        current = `${current} ${part}`.trim();
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function pickTurkishVoice() {
  const voices = window.speechSynthesis.getVoices() || [];
  const turkish = voices.filter((v) => /^tr(-|_|$)/i.test(v.lang));
  return (
    turkish.find((v) => /google|neural|natural|premium|enhanced/i.test(v.name)) ||
    turkish.find((v) => v.localService) ||
    turkish[0] ||
    null
  );
}

/** Başlıktan türetilen, her haberde aynı kalan dalga formu */
function buildWave(seed, count) {
  let h = 2166136261;
  for (const ch of String(seed || 'kuraline')) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  const bars = [];
  for (let i = 0; i < count; i += 1) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    const r = (h >>> 0) / 4294967295;
    const envelope = 0.6 + 0.4 * Math.sin((i / (count - 1)) * Math.PI);
    bars.push(Math.round((0.22 + r * 0.78 * envelope) * 100));
  }
  return bars;
}

function formatTime(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function rateLabel(rate) {
  return `${rate}x`;
}

function Wave({ bars, progress, onSeek, compact = false }) {
  const pct = Math.min(100, Math.max(0, progress * 100));
  const handlePointer = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    onSeek(Math.min(0.999, Math.max(0, (event.clientX - rect.left) / rect.width)));
  };
  const handleKey = (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      onSeek(Math.min(0.999, progress + 0.05));
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      onSeek(Math.max(0, progress - 0.05));
    }
  };
  return (
    <div
      className={`news-tts-wave${compact ? ' news-tts-wave--sm' : ''}`}
      role="slider"
      tabIndex={0}
      aria-label="Okuma konumu"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      onClick={handlePointer}
      onKeyDown={handleKey}
    >
      {bars.map((height, i) => (
        <span
          key={i}
          className={(i + 0.5) / bars.length <= progress ? 'is-on' : undefined}
          style={{ height: `${height}%` }}
        />
      ))}
      <i className="news-tts-head" style={{ left: `${pct}%` }} aria-hidden />
    </div>
  );
}

function Equalizer() {
  return (
    <span className="news-tts-eq" aria-hidden>
      <span />
      <span />
      <span />
    </span>
  );
}

/**
 * Haberi sesli okur (WhatsApp sesli mesajı tarzında). Metni sayfadaki bloklardan toplar,
 * okunan paragrafı vurgular. Tarayıcının konuşma motorunu kullanır; sunucu ya da ücret yok.
 */
export default function NewsListenBar({ title, lead, contentRef }) {
  const [supported, setSupported] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | playing | paused
  const [rateIndex, setRateIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [totalChars, setTotalChars] = useState(0);
  const [barVisible, setBarVisible] = useState(true);

  const queueRef = useRef([]); // [{ text, el }]
  const offsetsRef = useRef([]); // her parçanın başladığı karakter konumu
  const totalCharsRef = useRef(1);
  const indexRef = useRef(0);
  const statusRef = useRef('idle');
  const rateRef = useRef(RATES[0]);
  const voiceRef = useRef(null);
  const activeElRef = useRef(null);
  const utteranceRef = useRef(null); // Chrome onend'i kaybetmesin diye referans tutulur
  const chunkElapsedRef = useRef(0);
  const barRef = useRef(null);

  const bars = useMemo(() => buildWave(title, BAR_COUNT), [title]);
  const miniBars = useMemo(() => buildWave(title, MINI_BAR_COUNT), [title]);

  const buildQueue = useCallback(() => {
    const items = [];
    const push = (text, el) => splitSentences(text).forEach((chunk) => items.push({ text: chunk, el }));
    push(title, null);
    if (lead) push(lead, null);
    const root = contentRef?.current;
    if (root) {
      root.querySelectorAll('h2, h3, p, li').forEach((el) => {
        if (el.closest('figure, figcaption')) return;
        if (el.tagName === 'P' && el.closest('li')) return; // liste içindeki paragrafı iki kez okuma
        push(el.textContent, el);
      });
    }
    let offset = 0;
    offsetsRef.current = items.map((item) => {
      const start = offset;
      offset += item.text.length;
      return start;
    });
    queueRef.current = items;
    totalCharsRef.current = offset || 1;
    return offset;
  }, [title, lead, contentRef]);

  useEffect(() => {
    if (!supportsSpeech()) return undefined;
    const loadVoice = () => {
      voiceRef.current = pickTurkishVoice();
    };
    loadVoice();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoice);
    // Süreyi baştan gösterebilmek için metni bir kez ölç
    const frame = requestAnimationFrame(() => {
      setTotalChars(buildQueue());
      setSupported(true);
    });
    return () => {
      cancelAnimationFrame(frame);
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoice);
      utteranceRef.current = null;
      window.speechSynthesis.cancel();
      activeElRef.current?.classList.remove(ACTIVE_CLASS);
    };
  }, [buildQueue]);

  // Çubuk ekrandan çıkınca alttaki mini oynatıcı görünür
  useEffect(() => {
    const el = barRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => setBarVisible(entry.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [supported]);

  // Konuşma motoru kelime konumu vermediği için ilerlemeyi tahmini hızla akıt
  useEffect(() => {
    if (status !== 'playing') return undefined;
    const id = setInterval(() => {
      const item = queueRef.current[indexRef.current];
      if (!item) return;
      chunkElapsedRef.current = Math.min(
        item.text.length * 0.97,
        chunkElapsedRef.current + 0.2 * CHARS_PER_SEC * rateRef.current
      );
      setProgress((offsetsRef.current[indexRef.current] + chunkElapsedRef.current) / totalCharsRef.current);
    }, 200);
    return () => clearInterval(id);
  }, [status]);

  const setActiveEl = useCallback((el) => {
    if (activeElRef.current === el) return;
    activeElRef.current?.classList.remove(ACTIVE_CLASS);
    activeElRef.current = el || null;
    if (!el) return;
    el.classList.add(ACTIVE_CLASS);
    const rect = el.getBoundingClientRect();
    if (rect.top < 96 || rect.bottom > window.innerHeight - 110) {
      window.scrollTo({ top: window.scrollY + rect.top - window.innerHeight * 0.3, behavior: 'smooth' });
    }
  }, []);

  const finish = useCallback(() => {
    statusRef.current = 'idle';
    setStatus('idle');
    indexRef.current = 0;
    chunkElapsedRef.current = 0;
    setProgress(0);
    setActiveEl(null);
  }, [setActiveEl]);

  const speakFrom = useCallback(
    function speakChunk(index) {
      const item = queueRef.current[index];
      if (!item) {
        finish();
        return;
      }
      indexRef.current = index;
      chunkElapsedRef.current = 0;
      setProgress(offsetsRef.current[index] / totalCharsRef.current);
      setActiveEl(item.el);

      const utterance = new SpeechSynthesisUtterance(item.text);
      utterance.lang = 'tr-TR';
      if (voiceRef.current) utterance.voice = voiceRef.current;
      utterance.rate = rateRef.current;
      utterance.onend = () => {
        if (utteranceRef.current !== utterance || statusRef.current !== 'playing') return;
        speakChunk(index + 1);
      };
      utterance.onerror = (event) => {
        if (utteranceRef.current !== utterance) return;
        // cancel() kendi 'interrupted' hatasını üretir; bu bilinçli durdurmadır
        if (event.error === 'interrupted' || event.error === 'canceled') return;
        if (statusRef.current === 'playing') speakChunk(index + 1);
      };
      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    },
    [finish, setActiveEl]
  );

  const startAt = useCallback(
    (index) => {
      utteranceRef.current = null;
      window.speechSynthesis.cancel();
      statusRef.current = 'playing';
      setStatus('playing');
      speakFrom(index);
    },
    [speakFrom]
  );

  const play = useCallback(() => {
    if (statusRef.current === 'idle' || queueRef.current.length === 0) {
      setTotalChars(buildQueue());
      indexRef.current = 0;
    }
    startAt(indexRef.current);
  }, [buildQueue, startAt]);

  // Duraklat = kes ve kaldığı parçayı hatırla (pause() Android'de güvenilmez)
  const pause = useCallback(() => {
    statusRef.current = 'paused';
    setStatus('paused');
    utteranceRef.current = null;
    window.speechSynthesis.cancel();
  }, []);

  const stop = useCallback(() => {
    utteranceRef.current = null;
    window.speechSynthesis.cancel();
    finish();
  }, [finish]);

  const seek = useCallback(
    (fraction) => {
      if (statusRef.current === 'idle' || queueRef.current.length === 0) setTotalChars(buildQueue());
      const target = fraction * totalCharsRef.current;
      const offsets = offsetsRef.current;
      let index = offsets.length - 1;
      for (let i = 0; i < offsets.length; i += 1) {
        if (offsets[i] + queueRef.current[i].text.length > target) {
          index = i;
          break;
        }
      }
      startAt(Math.max(0, index));
    },
    [buildQueue, startAt]
  );

  const cycleRate = () => {
    const next = (rateIndex + 1) % RATES.length;
    setRateIndex(next);
    rateRef.current = RATES[next];
    // Yeni hız mevcut parçadan itibaren geçerli olsun
    if (statusRef.current === 'playing') startAt(indexRef.current);
  };

  if (!supported) return null;

  const rate = RATES[rateIndex];
  const totalSec = (totalChars || 1) / (CHARS_PER_SEC * rate);
  const elapsedSec = progress * totalSec;
  const isPlaying = status === 'playing';
  const isActive = status !== 'idle';
  const toggle = isPlaying ? pause : play;
  const showMini = isActive && !barVisible;
  const speedButton = (
    <button
      type="button"
      className={`news-tts-speed${rate !== 1 ? ' is-fast' : ''}`}
      onClick={cycleRate}
      aria-label={`Okuma hızı ${rateLabel(rate)}, değiştir`}
    >
      {rateLabel(rate)}
    </button>
  );

  return (
    <>
      <div ref={barRef} className={`news-tts${isActive ? ' is-active' : ''}${isPlaying ? ' is-playing' : ''}`}>
        <button
          type="button"
          className="news-tts-play"
          onClick={toggle}
          aria-label={isPlaying ? 'Okumayı duraklat' : status === 'paused' ? 'Okumaya devam et' : 'Haberi sesli dinle'}
        >
          {isPlaying ? <Pause size={20} fill="currentColor" aria-hidden /> : <Play size={20} fill="currentColor" aria-hidden />}
        </button>

        <div className="news-tts-main">
          <Wave bars={bars} progress={progress} onSeek={seek} />
          <div className="news-tts-meta">
            <span className="news-tts-label">
              {isPlaying ? <Equalizer /> : null}
              {status === 'idle' ? 'Haberi dinle' : isPlaying ? 'Okunuyor' : 'Duraklatıldı'}
            </span>
            <span className="news-tts-time">
              {isActive ? (
                <>
                  <b>{formatTime(elapsedSec)}</b> / {formatTime(totalSec)}
                </>
              ) : (
                formatTime(totalSec)
              )}
            </span>
          </div>
        </div>

        {speedButton}
        {isActive && (
          <button type="button" className="news-tts-close" onClick={stop} aria-label="Okumayı bitir">
            <X size={15} aria-hidden />
          </button>
        )}
      </div>

      {showMini && (
        <div className={`news-tts-mini${isPlaying ? ' is-playing' : ''}`} role="region" aria-label="Sesli okuma">
          <button
            type="button"
            className="news-tts-play news-tts-play--sm"
            onClick={toggle}
            aria-label={isPlaying ? 'Duraklat' : 'Devam et'}
          >
            {isPlaying ? <Pause size={16} fill="currentColor" aria-hidden /> : <Play size={16} fill="currentColor" aria-hidden />}
          </button>
          <div className="news-tts-main">
            <div className="news-tts-meta news-tts-meta--top">
              <span className="news-tts-mini-title">{title}</span>
              <span className="news-tts-time">
                <b>{formatTime(elapsedSec)}</b>
              </span>
            </div>
            <Wave bars={miniBars} progress={progress} onSeek={seek} compact />
          </div>
          {speedButton}
          <button type="button" className="news-tts-close" onClick={stop} aria-label="Okumayı bitir">
            <X size={14} aria-hidden />
          </button>
        </div>
      )}
    </>
  );
}
