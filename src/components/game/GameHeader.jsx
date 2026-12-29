import { lazy, Suspense, useState, useRef, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Eye, Image as ImageIcon, ChevronLeft, ChevronRight, X, ZoomIn, Wrench, Play, ArrowUpRight } from 'lucide-react';
import SocialShare from './SocialShare';
import { getToolsForGame } from '../../constants/gameTools';
import { CARD_FALLBACK_IMAGE, handleImageFallback } from '../../constants/media';
import { coverSrc } from '../../lib/coverImage';
import { gameQuickAnswer, gameRuleQuestion } from '../../lib/seoMeta';
import { storyMinutes } from '../../lib/gameStory';
import './GameStory.css';

const GameStory = lazy(() => import('./GameStory'));

export default function GameHeader({ game, viewCount, selectedImage, setSelectedImage }) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const thumbnailScrollRef = useRef(null);
  // Hikâye modu: ?hikaye=1 ile paylaşılan bağlantı doğrudan hikâyeyi açar
  const [params] = useSearchParams();
  const hasStory = Array.isArray(game.rules) && game.rules.length >= 3;
  const [story, setStory] = useState(() => params.get('hikaye') === '1');
  const storyOpen = hasStory && story;

  const cover = coverSrc(game, 1200) || CARD_FALLBACK_IMAGE;
  const extras = (game.gallery || []).filter((img) => img && img !== game.image);
  const allImages = [cover, ...extras];
  // İnsanların aradığı soru ve kısa cevabı sayfanın başında: "Körebe kuralı ne?"
  const question = gameRuleQuestion(game);
  const answer = gameQuickAnswer(game);
  const currentImage = selectedImage || cover;
  const currentIndex = allImages.indexOf(currentImage) >= 0 ? allImages.indexOf(currentImage) : 0;
  const views = Number(viewCount) || 0;

  const openLightbox = (index = 0) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };
  const closeLightbox = () => setLightboxOpen(false);
  const goToPrev = () => setLightboxIndex((i) => (i <= 0 ? allImages.length - 1 : i - 1));
  const goToNext = () => setLightboxIndex((i) => (i >= allImages.length - 1 ? 0 : i + 1));

  useEffect(() => {
    if (!lightboxOpen) return undefined;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') goToPrev();
      if (e.key === 'ArrowRight') goToNext();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lightboxOpen, allImages.length]);

  const scrollThumbnail = (direction) => {
    thumbnailScrollRef.current?.scrollBy({ left: direction * 160, behavior: 'smooth' });
  };

  const relatedTools = getToolsForGame(game);

  return (
    <header className="gd-hero">
      {/* Başlık ve özet */}
      <div className="gd-hero-head">
        <div className="gd-hero-meta">
          <span className="gd-chip gd-chip--accent">{game.category}</span>
          <span className="gd-hero-views">
            <Eye size={14} aria-hidden="true" />
            {views.toLocaleString('tr-TR')} görüntülenme
          </span>
          <div className="gd-hero-share">
            <SocialShare game={game} />
          </div>
        </div>
        <h1 className="gd-hero-title">{game.name} Nasıl Oynanır?</h1>
        {answer && question ? <h2 className="gd-hero-question">{question}</h2> : null}
        {answer ? <p className="game-answer gd-hero-lede">{answer}</p> : null}

        {hasStory ? (
          <button type="button" className="gd-story" onClick={() => setStory(true)}>
            <span className="gd-story-ring" aria-hidden="true">
              <img src={coverSrc(game, 160) || CARD_FALLBACK_IMAGE} alt="" width="52" height="52" onError={handleImageFallback} />
            </span>
            <span className="gd-story-copy">
              <strong>Hikâye gibi izle</strong>
              <span>
                {game.rules.length} adım, yaklaşık {storyMinutes(game)}. Dokunarak ilerle, istersen sesli dinle
              </span>
            </span>
            <span className="gd-story-play" aria-hidden="true">
              <Play size={18} />
            </span>
          </button>
        ) : null}

        {relatedTools.length > 0 && (
          <div className="gd-hero-actions">
            {relatedTools.map((tool) => (
              <Link key={tool.link} to={tool.link} className={`gd-tool-cta${tool.play ? ' gd-tool-cta--play' : ''}`}>
                <span className="gd-tool-cta-icon" aria-hidden="true">
                  {tool.play ? <Play size={20} /> : <Wrench size={20} />}
                </span>
                <span className="gd-tool-cta-body">
                  <strong>{tool.label}</strong>
                  <span>{tool.note}</span>
                </span>
                <span className="gd-tool-cta-arrow" aria-hidden="true">
                  <ArrowUpRight size={18} />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Galeri */}
      <div className="gd-hero-media">
        <button
          type="button"
          className="gd-hero-figure"
          onClick={() => openLightbox(currentIndex)}
          aria-label={`${game.name} görselini büyüt`}
        >
          <img
            src={currentImage}
            alt={`${game.name} nasıl oynanır — kapak görseli`}
            className="gd-hero-img"
            loading="eager"
            fetchPriority="high"
            decoding="async"
            width="1000"
            height="750"
            onError={handleImageFallback}
          />
          <span className="gd-hero-zoom" aria-hidden="true">
            <ZoomIn size={14} />
            Büyüt
          </span>
          {allImages.length > 1 && (
            <span className="gd-hero-count" aria-hidden="true">
              <ImageIcon size={12} />
              {currentIndex + 1} / {allImages.length}
            </span>
          )}
        </button>

        {allImages.length > 1 && (
          <div className="gd-thumbs-wrap">
            {allImages.length > 5 && (
              <>
                <button
                  type="button"
                  onClick={() => scrollThumbnail(-1)}
                  className="gd-thumb-nav gd-thumb-nav--prev"
                  aria-label="Önceki fotoğraflar"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => scrollThumbnail(1)}
                  className="gd-thumb-nav gd-thumb-nav--next"
                  aria-label="Sonraki fotoğraflar"
                >
                  <ChevronRight size={16} />
                </button>
              </>
            )}
            <div ref={thumbnailScrollRef} className="gd-thumbs">
              {allImages.map((img, index) => {
                const isSelected = (index === 0 && !selectedImage) || selectedImage === img;
                return (
                  <button
                    key={index}
                    type="button"
                    onClick={() => setSelectedImage(index === 0 ? null : img)}
                    className={`gd-thumb${isSelected ? ' is-active' : ''}`}
                    aria-label={`${index + 1}. görseli göster`}
                    aria-pressed={isSelected}
                  >
                    <img
                      src={img}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      width="72"
                      height="54"
                      onError={handleImageFallback}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {storyOpen ? (
        <Suspense fallback={null}>
          <GameStory game={game} onClose={() => setStory(false)} />
        </Suspense>
      ) : null}

      {/* Lightbox */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[100] bg-charcoal-950/95 flex items-center justify-center"
          onClick={closeLightbox}
          role="dialog"
          aria-modal="true"
          aria-label="Fotoğraf galerisi"
        >
          <button
            type="button"
            onClick={closeLightbox}
            className="absolute top-[calc(1rem+var(--safe-top))] right-[calc(1rem+var(--safe-right))] z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
            aria-label="Kapat"
          >
            <X size={22} />
          </button>

          {allImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); goToPrev(); }}
                className="absolute left-[calc(1rem+var(--safe-left))] top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
                aria-label="Önceki"
              >
                <ChevronLeft size={26} />
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); goToNext(); }}
                className="absolute right-[calc(1rem+var(--safe-right))] top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
                aria-label="Sonraki"
              >
                <ChevronRight size={26} />
              </button>
            </>
          )}

          <div
            className="max-w-5xl max-h-[90vh] w-full px-4 flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={allImages[lightboxIndex]}
              alt={`${game.name} büyük görsel ${lightboxIndex + 1}`}
              className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl"
              loading="eager"
              decoding="async"
              width="1200"
              height="800"
            />
          </div>

          {allImages.length > 1 && (
            <div className="absolute bottom-[calc(1rem+var(--safe-bottom))] left-1/2 -translate-x-1/2 text-sm font-medium text-white/80">
              {lightboxIndex + 1} / {allImages.length}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
