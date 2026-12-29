import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ArrowRight, Lightbulb, LoaderCircle, Pause, Play, RotateCcw, Share2, Volume2, VolumeX, X } from 'lucide-react';
import { getToolsForGame } from '../../constants/gameTools';
import { CARD_FALLBACK_IMAGE, handleImageFallback } from '../../constants/media';
import { coverSrc } from '../../lib/coverImage';
import { resolveShareUrl } from '../../lib/share';
import { trackEvent } from '../../utils/analytics';
import { buildStorySlides, slideSeconds, speechUrl } from '../../lib/gameStory';
import './GameStory.css';

/**
 * Hikâye modu: kurallar tam ekran, dokunarak ilerleyen kartlar olarak okunur.
 * Sağa dokun ileri, sola dokun geri, basılı tut durdur; ← → boşluk Esc klavyede aynı işi görür.
 * Ses açıkken kartı sunucuda üretilen doğal ses okur (bkz. server/ai/speak.js) ve kayıt bitince
 * sonraki karta geçilir. Ses gelmezse sessiz moda dönülür; tarayıcının robot sesi kullanılmaz.
 */
export default function GameStory({ game, onClose }) {
  const slides = useMemo(() => buildStorySlides(game), [game]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [voice, setVoice] = useState(false);
  // Çalan kaydın süresi (sn); 0 iken kayıt henüz yükleniyor
  const [audioSecs, setAudioSecs] = useState(0);
  const [note, setNote] = useState('');
  const audio = useRef(null);
  const hold = useRef({ timer: 0, held: false });
  const root = useRef(null);
  const slide = slides[index];
  const last = index === slides.length - 1;
  const cover = coverSrc(game, 1200) || CARD_FALLBACK_IMAGE;
  const tools = getToolsForGame(game);

  const go = useCallback(
    (step) => {
      setPaused(false);
      setIndex((i) => Math.min(slides.length - 1, Math.max(0, i + step)));
    },
    [slides.length]
  );

  // Sayfa arkada kaymasın, odak pencerede kalsın
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    root.current?.focus({ preventScroll: true });
    trackEvent('story_open', game.slug);
    return () => {
      document.body.style.overflow = before;
    };
  }, [game.slug]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
      else if (event.key === 'ArrowRight') go(1);
      else if (event.key === 'ArrowLeft') go(-1);
      else if (event.key === ' ') {
        event.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, onClose]);

  useEffect(() => {
    if (last) trackEvent('story_done', game.slug);
  }, [last, game.slug]);

  // Sesli okuma: kart değişince o kartın kaydı çalar, bitince ilerler
  const voiceUrl = voice ? speechUrl(game, slides, index) : null;
  const nextUrl = voice ? speechUrl(game, slides, index + 1) : null;
  useEffect(() => {
    const player = audio.current;
    if (!voiceUrl || !player) return undefined;
    let live = true;
    const onPlaying = () => live && setAudioSecs(Number.isFinite(player.duration) && player.duration > 0 ? player.duration : 8);
    const onEnded = () => live && go(1);
    const onError = () => {
      if (!live) return;
      setVoice(false);
      setNote('Ses şu an açılamadı, sessiz devam ediyoruz.');
    };
    player.addEventListener('playing', onPlaying);
    player.addEventListener('ended', onEnded);
    player.addEventListener('error', onError);
    player.src = voiceUrl;
    player.play().catch((err) => err?.name === 'NotAllowedError' && live && setPaused(true));
    return () => {
      live = false;
      player.removeEventListener('playing', onPlaying);
      player.removeEventListener('ended', onEnded);
      player.removeEventListener('error', onError);
      player.pause();
      setAudioSecs(0);
    };
  }, [voiceUrl, go]);
  // Sıradaki kartın kaydı şimdiden hazırlansın
  useEffect(() => {
    if (nextUrl) fetch(nextUrl).catch(() => {});
  }, [nextUrl]);
  useEffect(() => {
    const player = audio.current;
    if (!voiceUrl || !player) return;
    if (paused) player.pause();
    else if (player.paused && player.src) player.play().catch(() => {});
  }, [paused, voiceUrl]);
  useEffect(() => {
    if (!note) return undefined;
    const timer = window.setTimeout(() => setNote(''), 4000);
    return () => window.clearTimeout(timer);
  }, [note]);
  const toggleVoice = () => {
    setNote('');
    setVoice((v) => !v);
    trackEvent('story_voice', game.slug);
  };
  const loadingVoice = Boolean(voiceUrl) && audioSecs === 0;

  // Dokunma: kısa dokunuş ileri/geri, basılı tutmak durdurur
  const press = () => {
    hold.current.held = false;
    hold.current.timer = window.setTimeout(() => {
      hold.current.held = true;
      setPaused(true);
    }, 220);
  };
  const release = (step) => {
    window.clearTimeout(hold.current.timer);
    if (hold.current.held) setPaused(false);
    else go(step);
  };
  const cancel = () => {
    window.clearTimeout(hold.current.timer);
    if (hold.current.held) setPaused(false);
  };
  const zone = (step, label) => ({
    type: 'button',
    'aria-label': label,
    onPointerDown: press,
    onPointerUp: () => release(step),
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onContextMenu: (event) => event.preventDefault(),
  });

  const share = async () => {
    const url = `${resolveShareUrl(`/oyun/${game.slug}`)}?hikaye=1`;
    const text = `${game.name} kuralları ${slides.length - 2} adımda:`;
    trackEvent('story_share', game.slug);
    try {
      if (navigator.share) await navigator.share({ title: `${game.name} nasıl oynanır?`, text, url });
      else window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener');
    } catch {
      /* paylaşım penceresi kapatıldı */
    }
  };

  return createPortal(
    <div className="gs" role="dialog" aria-modal="true" aria-label={`${game.name}: hikâye modu`} ref={root} tabIndex={-1}>
      <img className="gs-backdrop" src={cover} alt="" aria-hidden onError={handleImageFallback} />
      <div className={`gs-frame gs-frame--${slide.kind}`}>
        {slide.kind === 'cover' || slide.kind === 'end' ? <img className="gs-photo" src={cover} alt="" onError={handleImageFallback} /> : null}

        <div className="gs-bars" aria-hidden>
          {slides.map((s, i) => (
            <span key={s.key} className={i < index ? 'is-done' : ''}>
              {i === index && !last ? (
                <i
                  key={`${index}-${voiceUrl ? audioSecs : 'sessiz'}`}
                  style={{
                    animationDuration: `${voiceUrl ? audioSecs || 1 : slideSeconds(s)}s`,
                    animationPlayState: paused || loadingVoice ? 'paused' : 'running',
                  }}
                  onAnimationEnd={() => !voiceUrl && go(1)}
                />
              ) : null}
            </span>
          ))}
        </div>

        <div className="gs-top">
          <span className="gs-brand">
            <b>{game.name}</b>
            <small>{slide.kicker}</small>
          </span>
          <button type="button" className="gs-icon" onClick={toggleVoice} aria-pressed={voice} aria-busy={loadingVoice} aria-label={voice ? 'Sesli anlatımı kapat' : 'Sesli anlat'}>
            {loadingVoice ? <LoaderCircle size={20} className="gs-spin" aria-hidden /> : voice ? <Volume2 size={20} aria-hidden /> : <VolumeX size={20} aria-hidden />}
          </button>
          {last ? null : (
            <button type="button" className="gs-icon" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Devam et' : 'Durdur'}>
              {paused ? <Play size={20} aria-hidden /> : <Pause size={20} aria-hidden />}
            </button>
          )}
          <button type="button" className="gs-icon" onClick={onClose} aria-label="Hikâyeyi kapat">
            <X size={22} aria-hidden />
          </button>
        </div>

        {last ? null : (
          <>
            <button className="gs-zone gs-zone--prev" {...zone(-1, 'Önceki kart')} />
            <button className="gs-zone gs-zone--next" {...zone(1, 'Sonraki kart')} />
          </>
        )}

        {note ? (
          <p className="gs-note" role="status">
            {note}
          </p>
        ) : null}
        {/* Tek oynatıcı: iOS yalnız ilk dokunuşla açılan oynatıcının sonraki kayıtları çalmasına izin verir */}
        <audio ref={audio} preload="auto" hidden />

        <div className="gs-body" key={slide.key} aria-live="polite">
          {slide.kind === 'cover' ? (
            <>
              <span className="gs-chip">{game.category}</span>
              <h2 className="gs-title">{game.name}</h2>
              <p className="gs-lede">{slide.text}</p>
              <ul className="gs-meta">
                {slide.meta.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <p className="gs-hint">İlerlemek için sağa dokun</p>
            </>
          ) : null}
          {slide.kind === 'rule' ? (
            <>
              <span className="gs-step" aria-hidden>
                {slide.number}
              </span>
              {slide.head ? <h2 className="gs-head">{slide.head}</h2> : null}
              <p className={`gs-text${slide.text.length > 190 ? ' gs-text--long' : ''}`}>{slide.text}</p>
            </>
          ) : null}
          {slide.kind === 'tip' ? (
            <>
              <span className="gs-bulb" aria-hidden>
                <Lightbulb size={26} />
              </span>
              {slide.head ? <h2 className="gs-head">{slide.head}</h2> : null}
              <p className={`gs-text${slide.text.length > 190 ? ' gs-text--long' : ''}`}>{slide.text}</p>
            </>
          ) : null}
          {slide.kind === 'end' ? (
            <>
              <h2 className="gs-title">Hazırsın.</h2>
              <p className="gs-lede">{game.name} kurallarını öğrendin. Şimdi masaya.</p>
              <div className="gs-actions">
                {tools.slice(0, 1).map((tool) => (
                  <Link key={tool.link} to={tool.link} className="gs-btn gs-btn--main" onClick={onClose}>
                    {tool.label}
                    <ArrowRight size={18} aria-hidden />
                  </Link>
                ))}
                <button type="button" className={`gs-btn${tools.length ? '' : ' gs-btn--main'}`} onClick={share}>
                  <Share2 size={18} aria-hidden />
                  Arkadaşlarına gönder
                </button>
                <button type="button" className="gs-btn" onClick={onClose}>
                  Rehberin tamamını oku
                </button>
                <button type="button" className="gs-link" onClick={() => setIndex(0)}>
                  <RotateCcw size={15} aria-hidden />
                  Baştan izle
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>,
    document.body
  );
}
