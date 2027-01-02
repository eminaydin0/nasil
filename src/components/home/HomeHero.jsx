import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Gamepad2, Layers, Wrench } from 'lucide-react';
import { LCP_HERO_IMAGE, heroImageSrc } from '../../constants/lcpHero';
import { SITE_TOOLS } from '../../constants/tools';
import { useSiteStats } from '../../hooks/useSiteStats';
import { normalizeSlideHref } from './HeroCarousel';
import { getSlides, readCachedSlides } from '../../lib/heroSlides';

const SLIDE_MS = 6500;

const FALLBACK_SLIDE = {
  id: 'fallback',
  badge: 'Tüm oyunlar, tek platform',
  title: 'Oyunların kuralı burada!',
  description: 'Kurallar, yazboz, haberler ve masa başı araçlar. Oynamadan önce kuralı burada öğren.',
  button_text: 'Hemen başla',
  button_link: '/oyunlar',
};

function titleParts(title) {
  const words = String(title || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { line: FALLBACK_SLIDE.title, accent: '' };
  if (words.length === 1) return { line: '', accent: words[0] };
  // "Red Dead Redemption 2", "Grand Theft Auto V": tek rakam/harf alt satırda yalnız kalmasın
  const take = words.length > 2 && words[words.length - 1].length <= 2 ? 2 : 1;
  return { line: words.slice(0, -take).join(' '), accent: words.slice(-take).join(' ') };
}

function SlideLink({ href, className, children }) {
  const target = normalizeSlideHref(href);
  if (target.startsWith('http://') || target.startsWith('https://')) {
    return (
      <a className={className} href={target} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  return (
    <Link className={className} to={target}>
      {children}
    </Link>
  );
}

function HeroStage({ slides, loading, index, paused, setPaused, go, goTo }) {
  const touchX = useRef(null);
  const count = slides.length;
  const next = count > 1 ? slides[(index + 1) % count] : null;

  const onPointerEnter = (event) => {
    if (event.pointerType === 'mouse') setPaused(true);
  };
  const onPointerLeave = (event) => {
    if (event.pointerType === 'mouse') setPaused(false);
  };
  const onTouchStart = (event) => {
    touchX.current = event.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (event) => {
    if (touchX.current == null) return;
    const dx = (event.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
  };
  const onKeyDown = (event) => {
    if (event.key === 'ArrowRight') go(1);
    else if (event.key === 'ArrowLeft') go(-1);
  };

  return (
    <div
      className={`home-hero-visual${paused ? ' is-paused' : ''}`}
      style={{ '--hero-ms': `${SLIDE_MS}ms` }}
      role={count > 1 ? 'region' : undefined}
      aria-roledescription={count > 1 ? 'carousel' : undefined}
      aria-label={count > 1 ? 'Öne çıkanlar' : undefined}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onKeyDown={onKeyDown}
    >
      <div className="home-hero-glow" aria-hidden />
      {count === 0 && loading ? (
        <span className="home-hero-skeleton" aria-hidden />
      ) : count === 0 ? (
        <img
          className="home-hero-fallback"
          src={LCP_HERO_IMAGE}
          alt="Okey, tavla, satranç, kart ve zar"
          width="1280"
          height="720"
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
      ) : (
        slides.map((slide, slideIndex) => {
          const on = slideIndex === index;
          const near = on || slideIndex === 0 || slideIndex === (index + 1) % count;
          return (
            <div
              key={slide.id}
              className={`home-hero-slide${on ? ' is-on' : ''}`}
              aria-hidden={!on}
            >
              <img
                src={heroImageSrc(slide.image_url)}
                alt={on ? slide.title || '' : ''}
                width="1280"
                height="720"
                loading={near ? 'eager' : 'lazy'}
                fetchPriority={slideIndex === 0 ? 'high' : 'low'}
                decoding="async"
              />
            </div>
          );
        })
      )}
      <span className="home-hero-shade" aria-hidden />

      {count > 1 && (
        <div className="home-hero-controls">
          {next && (
            <button
              type="button"
              className="home-hero-next"
              onClick={() => go(1)}
              aria-label={`Sıradaki: ${next.title || 'sonraki slayt'}`}
            >
              <span className="home-hero-next-thumb">
                <img
                  src={heroImageSrc(next.image_url)}
                  alt=""
                  width="96"
                  height="54"
                  loading="lazy"
                  decoding="async"
                />
              </span>
              <span className="home-hero-next-copy">
                <small>Sıradaki</small>
                <strong>{next.title}</strong>
              </span>
              <ChevronRight size={16} aria-hidden className="home-hero-next-arrow" />
            </button>
          )}

          <div className="home-hero-rail">
            <span className="home-hero-count" aria-live="polite">
              <b>{String(index + 1).padStart(2, '0')}</b>
              <em>/</em>
              {String(count).padStart(2, '0')}
            </span>
            <div className="home-hero-dots">
              {slides.map((slide, slideIndex) => {
                const state =
                  slideIndex === index ? ' is-on' : slideIndex < index ? ' is-done' : '';
                return (
                  <button
                    key={slide.id}
                    type="button"
                    className={`home-hero-dot${state}`}
                    onClick={() => goTo(slideIndex)}
                    aria-label={`Slayt ${slideIndex + 1}: ${slide.title || ''}`}
                    aria-current={slideIndex === index ? 'true' : undefined}
                  >
                    <span
                      className="home-hero-dot-fill"
                      onAnimationEnd={slideIndex === index ? () => go(1) : undefined}
                    />
                  </button>
                );
              })}
            </div>
            <div className="home-hero-arrows">
              <button type="button" aria-label="Önceki slayt" onClick={() => go(-1)}>
                <ChevronLeft size={16} />
              </button>
              <button type="button" aria-label="Sonraki slayt" onClick={() => go(1)}>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function HomeHero({ games = [] }) {
  // Son görülen slaytlarla başla: yenilemede önce eski/sabit fotoğraf görünmesin
  const [slides, setSlides] = useState(() => readCachedSlides() || []);
  const [loading, setLoading] = useState(slides.length === 0);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  // Alt bölümdeki (HomeAbout) sayılarla aynı kaynak: aktif kategori tablosu ve oyun sayısı
  const { stats } = useSiteStats();
  const gameCount = stats.games || games.length;
  const categoryCount = stats.categories;
  const active = slides[index] || FALLBACK_SLIDE;
  const heading = titleParts(active.title);
  const kicker = (active.badge || '').trim() || FALLBACK_SLIDE.badge;
  const lead = (active.description || '').trim();
  const buttonText = (active.button_text || '').trim() || FALLBACK_SLIDE.button_text;

  useEffect(() => {
    let cancelled = false;
    getSlides()
      .then((rows) => {
        if (cancelled) return;
        const next = rows || [];
        setSlides((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
        setIndex((current) => (current < next.length ? current : 0));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Otomatik geçiş, aktif ilerleme çubuğunun animasyonu bitince olur:
  // duraklatma (hover) çubukla birlikte durur, elle geçiş süreyi sıfırlar.
  const go = (step) => {
    if (slides.length < 2) return;
    setIndex((current) => (current + step + slides.length) % slides.length);
  };
  const goTo = (target) => {
    if (target >= 0 && target < slides.length) setIndex(target);
  };

  return (
    <section className="home-hero" aria-labelledby="home-hero-title">
      <div className="container mx-auto px-3 sm:px-4">
        <div className="home-hero-stage">
          <div className="home-hero-copy">
            <div className="home-hero-copy-text" key={active.id}>
              <p className="home-kicker">{kicker}</p>
              <h1 id="home-hero-title" className="home-hero-title">
                {heading.line ? <span className="home-hero-line">{heading.line}</span> : null}
                {heading.accent ? <span>{heading.accent}</span> : null}
              </h1>
              {lead ? <p className="home-hero-lead">{lead}</p> : null}
              <div className="home-hero-actions">
                <SlideLink className="home-hero-go" href={active.button_link}>
                  {buttonText}
                  <ArrowRight size={18} aria-hidden />
                </SlideLink>
              </div>
            </div>

            {gameCount > 0 && categoryCount > 0 && (
              <ul className="home-hero-meter">
                <li>
                  <Gamepad2 size={18} aria-hidden />
                  <div>
                    <b className="home-hero-meter-value">{gameCount}</b>
                    <span className="home-hero-meter-label">oyun rehberi</span>
                  </div>
                </li>
                <li>
                  <Layers size={18} aria-hidden />
                  <div>
                    <b className="home-hero-meter-value">{categoryCount}</b>
                    <span className="home-hero-meter-label">kategori</span>
                  </div>
                </li>
                <li>
                  <Wrench size={18} aria-hidden />
                  <div>
                    <b className="home-hero-meter-value">{SITE_TOOLS.length}</b>
                    <span className="home-hero-meter-label">masa aracı</span>
                  </div>
                </li>
              </ul>
            )}
          </div>

          <HeroStage
            slides={slides}
            loading={loading}
            index={index}
            paused={paused}
            setPaused={setPaused}
            go={go}
            goTo={goTo}
          />
        </div>
      </div>
    </section>
  );
}

export default HomeHero;
