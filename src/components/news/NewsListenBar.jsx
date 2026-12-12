import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, RotateCw, X } from 'lucide-react';

const RATES = [1, 1.25, 1.5, 2];
const MAX_CHUNK = 220;
const CHARS_PER_SEC = 14.5; // Türkçe konuşma için yaklaşık hız (1x)
const BAR_COUNT = 48;
const MINI_BAR_COUNT = 36;
const ACTIVE_CLASS = 'news-tts-active';
const SKIP_SEC = 10;
const HL_SENTENCE = 'news-tts-sentence';
const HL_WORD = 'news-tts-word';

function supportsHighlights() {
  return typeof CSS !== 'undefined' && !!CSS.highlights && typeof Highlight !== 'undefined';
}

/**
 * Elemanın metnini, splitSentences ile aynı biçimde (boşluklar tek, uçlar kırpık) normalleştirir
 * ve her normal karakterin hangi metin düğümünde durduğunu tutar; vurgu aralığı buradan kurulur.
 */
function buildTextMap(el) {
  const map = [];
  let norm = '';
  let pendingSpace = null;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const data = node.data;
    for (let i = 0; i < data.length; i += 1) {
      if (/\s/.test(data[i])) {
        if (norm.length > 0 && !pendingSpace) pendingSpace = { node, i };
        continue;
      }
      if (pendingSpace) {
        norm += ' ';
        map.push(pendingSpace);
        pendingSpace = null;
      }
      norm += data[i];
      map.push({ node, i });
    }
  }
  return { norm, map };
}

/** Parça içindeki konumu kelime başına çeker (ortadan başlamasın) */
function wordStart(text, pos) {
  if (pos <= 0) return 0;
  const p = Math.min(pos, text.length - 1);
  if (text[p - 1] === ' ') return p;
  const space = text.lastIndexOf(' ', p - 1);
  return space < 0 ? 0 : space + 1;
}

function wordEnd(text, start) {
  const space = text.indexOf(' ', start);
  return space < 0 ? text.length : space;
}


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

function Wave({ bars, progress, onSeek, onStep, compact = false }) {
  const [drag, setDrag] = useState(null);
  const shown = drag ?? progress;
  const pct = Math.min(100, Math.max(0, shown * 100));
  const fractionAt = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return Math.min(0.999, Math.max(0, (event.clientX - rect.left) / rect.width));
  };
  const onPointerDown = (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setDrag(fractionAt(event));
  };
  const onPointerMove = (event) => {
    if (drag !== null) setDrag(fractionAt(event));
  };
  const onPointerUp = (event) => {
    if (drag === null) return;
    const fraction = fractionAt(event);
    setDrag(null);
    onSeek(fraction);
  };
  const handleKey = (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      onStep(SKIP_SEC);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      onStep(-SKIP_SEC);
    }
  };
  return (
    <div
      className={`news-tts-wave${compact ? ' news-tts-wave--sm' : ''}${drag !== null ? ' is-dragging' : ''}`}
      role="slider"
      tabIndex={0}
      aria-label="Okuma konumu"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => setDrag(null)}
      onKeyDown={handleKey}
    >
      {bars.map((height, i) => (
        <span
          key={i}
          className={(i + 0.5) / bars.length <= shown ? 'is-on' : undefined}
          style={{ height: `${height}%` }}
        />
      ))}
      <i className="news-tts-head" style={{ left: `${pct}%` }} aria-hidden />
    </div>
  );
}

function SkipButton({ dir, onClick, small = false }) {
  const Icon = dir < 0 ? RotateCcw : RotateCw;
  return (
    <button
      type="button"
      className={`news-tts-skip${small ? ' news-tts-skip--sm' : ''}`}
      onClick={onClick}
      aria-label={dir < 0 ? `${SKIP_SEC} saniye geri` : `${SKIP_SEC} saniye ileri`}
    >
      <Icon size={small ? 22 : 26} strokeWidth={1.6} aria-hidden />
      <span>{SKIP_SEC}</span>
    </button>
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
 * okunan cümleyi ve kelimeyi sarıyla vurgular. Tarayıcının konuşma motorunu kullanır; sunucu ya da ücret yok.
 *
 * Konum karakter cinsinden tutulur (parça + parça içi kayma); hız değişimi, duraklatma ve
 * ileri/geri hep o kelimeden devam eder. Süre 1x hıza göre gösterilir, hız değişince sıçramaz.
 */
export default function NewsListenBar({ title, lead, contentRef }) {
  const [supported, setSupported] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | playing | paused
  const [rateIndex, setRateIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [totalChars, setTotalChars] = useState(0);
  const [barVisible, setBarVisible] = useState(true);

  const queueRef = useRef([]); // [{ text, el, hl, start }]
  const offsetsRef = useRef([]); // her parçanın tüm metindeki başlangıcı
  const totalCharsRef = useRef(1);
  const indexRef = useRef(0); // okunan parça
  const partRef = useRef(0); // konuşmanın parça içinde başladığı karakter
  const spokenRef = useRef(0); // o konuşmada okunan karakter
  const boundaryRef = useRef(false); // motor kelime konumu veriyor mu
  const statusRef = useRef('idle');
  const rateRef = useRef(RATES[0]);
  const voiceRef = useRef(null);
  const activeElRef = useRef(null);
  const utteranceRef = useRef(null); // Chrome onend'i kaybetmesin diye referans tutulur
  const barRef = useRef(null);
  const textMapsRef = useRef(new WeakMap());
  const wordKeyRef = useRef('');

  const bars = useMemo(() => buildWave(title, BAR_COUNT), [title]);
  const miniBars = useMemo(() => buildWave(title, MINI_BAR_COUNT), [title]);

  const buildQueue = useCallback(() => {
    const items = [];
    textMapsRef.current = new WeakMap();
    const push = (text, el, hl) => {
      const chunks = splitSentences(text);
      const clean = chunks.length ? String(text).replace(/\s+/g, ' ').trim() : '';
      let cursor = 0;
      chunks.forEach((chunk) => {
        const start = hl ? clean.indexOf(chunk, cursor) : -1;
        if (start >= 0) cursor = start + chunk.length;
        items.push({ text: chunk, el, hl: start >= 0 ? hl : null, start });
      });
    };
    const root = contentRef?.current;
    const page = root?.closest('.news-article-page');
    const sameText = (el, text) =>
      el && el.textContent.replace(/\s+/g, ' ').trim() === String(text || '').replace(/\s+/g, ' ').trim();
    const titleEl = page?.querySelector('.news-article-title');
    const leadEl = page?.querySelector('.news-article-deck');
    push(title, null, sameText(titleEl, title) ? titleEl : null);
    if (lead) push(lead, null, sameText(leadEl, lead) ? leadEl : null);
    if (root) {
      root.querySelectorAll('h2, h3, p, li').forEach((el) => {
        if (el.closest('figure, figcaption')) return;
        if (el.tagName === 'P' && el.closest('li')) return; // liste içindeki paragrafı iki kez okuma
        push(el.textContent, el, el);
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

  const clearHighlights = useCallback(() => {
    wordKeyRef.current = '';
    if (!supportsHighlights()) return;
    CSS.highlights.delete(HL_SENTENCE);
    CSS.highlights.delete(HL_WORD);
  }, []);

  const rangeFor = useCallback((el, start, end) => {
    if (!el || start < 0 || end <= start) return null;
    let entry = textMapsRef.current.get(el);
    if (!entry) {
      entry = buildTextMap(el);
      textMapsRef.current.set(el, entry);
    }
    const a = entry.map[start];
    const b = entry.map[end - 1];
    if (!a || !b || !a.node.isConnected) return null;
    const range = document.createRange();
    range.setStart(a.node, a.i);
    range.setEnd(b.node, b.i + 1);
    return range;
  }, []);

  /** Okunan cümleyi ve kelimeyi (parça içi konum) sarıyla boyar */
  const paint = useCallback(
    (index, pos) => {
      if (!supportsHighlights()) return;
      const item = queueRef.current[index];
      if (!item?.hl) {
        clearHighlights();
        return;
      }
      const ws = wordStart(item.text, pos);
      const we = wordEnd(item.text, ws);
      const key = `${index}:${ws}`;
      if (wordKeyRef.current === key) return;
      const sentenceKey = wordKeyRef.current.split(':')[0];
      wordKeyRef.current = key;
      if (sentenceKey !== String(index)) {
        const sentence = rangeFor(item.hl, item.start, item.start + item.text.length);
        if (sentence) CSS.highlights.set(HL_SENTENCE, new Highlight(sentence));
        else CSS.highlights.delete(HL_SENTENCE);
      }
      const word = rangeFor(item.hl, item.start + ws, item.start + we);
      if (word) CSS.highlights.set(HL_WORD, new Highlight(word));
      else CSS.highlights.delete(HL_WORD);
    },
    [clearHighlights, rangeFor]
  );

  /** Tüm metindeki karakter konumunu → { index, offset } (kelime başına çekilmiş) */
  const locate = useCallback((abs) => {
    const items = queueRef.current;
    const offsets = offsetsRef.current;
    if (items.length === 0) return { index: 0, offset: 0 };
    const target = Math.min(Math.max(0, abs), totalCharsRef.current - 1);
    let index = items.length - 1;
    for (let i = 0; i < items.length; i += 1) {
      if (offsets[i] + items[i].text.length > target) {
        index = i;
        break;
      }
    }
    return { index, offset: wordStart(items[index].text, Math.round(target - offsets[index])) };
  }, []);

  const currentPos = useCallback(
    () => (offsetsRef.current[indexRef.current] || 0) + partRef.current + spokenRef.current,
    []
  );

  const syncProgress = useCallback(() => {
    setProgress(currentPos() / totalCharsRef.current);
    paint(indexRef.current, partRef.current + spokenRef.current);
  }, [currentPos, paint]);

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
      if (supportsHighlights()) {
        CSS.highlights.delete(HL_SENTENCE);
        CSS.highlights.delete(HL_WORD);
      }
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

  // Motor kelime konumu vermiyorsa ilerlemeyi tahmini hızla akıt
  useEffect(() => {
    if (status !== 'playing') return undefined;
    const id = setInterval(() => {
      if (boundaryRef.current) return;
      const item = queueRef.current[indexRef.current];
      if (!item) return;
      const remaining = item.text.length - partRef.current;
      spokenRef.current = Math.min(remaining * 0.97, spokenRef.current + 0.2 * CHARS_PER_SEC * rateRef.current);
      syncProgress();
    }, 200);
    return () => clearInterval(id);
  }, [status, syncProgress]);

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

  const moveTo = useCallback(
    (index, offset) => {
      indexRef.current = index;
      partRef.current = offset;
      spokenRef.current = 0;
      boundaryRef.current = false;
      setActiveEl(queueRef.current[index]?.el);
      syncProgress();
    },
    [setActiveEl, syncProgress]
  );

  const finish = useCallback(() => {
    statusRef.current = 'idle';
    setStatus('idle');
    indexRef.current = 0;
    partRef.current = 0;
    spokenRef.current = 0;
    setProgress(0);
    setActiveEl(null);
    clearHighlights();
  }, [setActiveEl, clearHighlights]);

  const speakFrom = useCallback(
    function speakChunk(index, offset = 0) {
      const item = queueRef.current[index];
      if (!item) {
        finish();
        return;
      }
      const text = item.text.slice(offset);
      if (!text.trim()) {
        speakChunk(index + 1, 0);
        return;
      }
      moveTo(index, offset);

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'tr-TR';
      if (voiceRef.current) utterance.voice = voiceRef.current;
      utterance.rate = rateRef.current;
      utterance.onboundary = (event) => {
        if (utteranceRef.current !== utterance) return;
        if (event.name && event.name !== 'word') return;
        boundaryRef.current = true;
        spokenRef.current = event.charIndex;
        syncProgress();
      };
      utterance.onend = () => {
        if (utteranceRef.current !== utterance || statusRef.current !== 'playing') return;
        speakChunk(index + 1, 0);
      };
      utterance.onerror = (event) => {
        if (utteranceRef.current !== utterance) return;
        // cancel() kendi 'interrupted' hatasını üretir; bu bilinçli durdurmadır
        if (event.error === 'interrupted' || event.error === 'canceled') return;
        if (statusRef.current === 'playing') speakChunk(index + 1, 0);
      };
      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    },
    [finish, moveTo, syncProgress]
  );

  const startAt = useCallback(
    (index, offset = 0) => {
      utteranceRef.current = null;
      window.speechSynthesis.cancel();
      statusRef.current = 'playing';
      setStatus('playing');
      speakFrom(index, offset);
    },
    [speakFrom]
  );

  const ensureQueue = useCallback(() => {
    if (statusRef.current === 'idle' || queueRef.current.length === 0) setTotalChars(buildQueue());
  }, [buildQueue]);

  const play = useCallback(() => {
    if (statusRef.current === 'idle' || queueRef.current.length === 0) {
      setTotalChars(buildQueue());
      startAt(0, 0);
      return;
    }
    startAt(indexRef.current, partRef.current);
  }, [buildQueue, startAt]);

  // Duraklat = kes ve okunan kelimeyi hatırla (pause() Android'de güvenilmez)
  const pause = useCallback(() => {
    const { index, offset } = locate(currentPos());
    statusRef.current = 'paused';
    setStatus('paused');
    utteranceRef.current = null;
    window.speechSynthesis.cancel();
    moveTo(index, offset);
  }, [currentPos, locate, moveTo]);

  const stop = useCallback(() => {
    utteranceRef.current = null;
    window.speechSynthesis.cancel();
    finish();
  }, [finish]);

  /** Konuma git: çalıyorsa oradan okur, duraklatılmışsa yerinde bekler, boştaysa başlatır */
  const seekChars = useCallback(
    (abs) => {
      ensureQueue();
      const { index, offset } = locate(abs);
      if (statusRef.current === 'paused') moveTo(index, offset);
      else startAt(index, offset);
    },
    [ensureQueue, locate, moveTo, startAt]
  );

  const seek = useCallback((fraction) => seekChars(fraction * totalCharsRef.current), [seekChars]);

  const step = useCallback(
    (seconds) => {
      const base = statusRef.current === 'idle' ? 0 : currentPos();
      seekChars(base + seconds * CHARS_PER_SEC);
    },
    [currentPos, seekChars]
  );

  const cycleRate = () => {
    const next = (rateIndex + 1) % RATES.length;
    setRateIndex(next);
    rateRef.current = RATES[next];
    // Yeni hız okunan kelimeden itibaren geçerli olsun
    if (statusRef.current === 'playing') {
      const { index, offset } = locate(currentPos());
      startAt(index, offset);
    }
  };

  if (!supported) return null;

  const rate = RATES[rateIndex];
  // Süre 1x içerik süresidir; hız yalnızca saatin akışını hızlandırır (zaman sıçramaz)
  const totalSec = (totalChars || 1) / CHARS_PER_SEC;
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
        <div className="news-tts-transport">
          <SkipButton dir={-1} onClick={() => step(-SKIP_SEC)} />
          <button
            type="button"
            className="news-tts-play"
            onClick={toggle}
            aria-label={isPlaying ? 'Okumayı duraklat' : status === 'paused' ? 'Okumaya devam et' : 'Haberi sesli dinle'}
          >
            {isPlaying ? <Pause size={20} fill="currentColor" aria-hidden /> : <Play size={20} fill="currentColor" aria-hidden />}
          </button>
          <SkipButton dir={1} onClick={() => step(SKIP_SEC)} />
        </div>

        <div className="news-tts-main">
          <Wave bars={bars} progress={progress} onSeek={seek} onStep={step} />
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
          <SkipButton dir={-1} onClick={() => step(-SKIP_SEC)} small />
          <button
            type="button"
            className="news-tts-play news-tts-play--sm"
            onClick={toggle}
            aria-label={isPlaying ? 'Duraklat' : 'Devam et'}
          >
            {isPlaying ? <Pause size={16} fill="currentColor" aria-hidden /> : <Play size={16} fill="currentColor" aria-hidden />}
          </button>
          <SkipButton dir={1} onClick={() => step(SKIP_SEC)} small />
          <div className="news-tts-main">
            <div className="news-tts-meta news-tts-meta--top">
              <span className="news-tts-mini-title">{title}</span>
              <span className="news-tts-time">
                <b>{formatTime(elapsedSec)}</b>
              </span>
            </div>
            <Wave bars={miniBars} progress={progress} onSeek={seek} onStep={step} compact />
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
