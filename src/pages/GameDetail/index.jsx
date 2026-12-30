import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useState, useEffect, useMemo, useRef } from 'react';
import SEO from '../../components/common/SEO';
import Breadcrumb, { BREADCRUMB_TEMPLATES } from '../../components/common/Breadcrumb';
import CommentSection from '../../components/game/CommentSection';
import GameHeader from '../../components/game/GameHeader';
import GameInfo from '../../components/game/GameInfo';
import GameContent from '../../components/game/GameContent';
import GameDigitalSection from '../../components/game/GameDigitalSection';
import GuideNav from '../../components/game/GuideNav';
import GuideSections from '../../components/game/GuideSections';
import GameSidebar from '../../components/game/GameSidebar';
import GameToc from '../../components/game/GameToc';
import VideoSection from '../../components/game/VideoSection';
import FAQAccordion from '../../components/game/FAQAccordion';
import SkeletonLoader from '../../components/common/SkeletonLoader';
import ErrorPage from '../ErrorPage';
import LoadErrorState from '../../components/common/LoadErrorState';
import { trackGameView } from '../../utils/analytics';
import { useGame } from '../../hooks/useGame';
import { supabase } from '../../lib/supabase';
import {
  buildGameSeoMeta,
  buildGameSections,
  buildGameStructuredData,
} from '../../lib/seoEngine';
import { isPublishableGame } from '../../constants/sitemapRoutes';
import { getGuide, guideNav } from '../../content/gameGuides';
import { gamePath } from '../../utils/gameSlugAlias';

function GameDetail() {
  const { slug } = useParams();
  const fromGuideBar = Boolean(useLocation().state?.guideBar);
  const { game, loading, notFound, aliasSlug, viewCount, refetch } = useGame(slug);
  const [games, setGames] = useState([]);
  // Seçili görsel oyuna bağlı: başka oyuna geçince kapağa döner
  const [picked, setPicked] = useState({ id: null, image: null });
  const selectedImage = picked.id === game?.id ? picked.image : null;
  const setSelectedImage = (image) => setPicked({ id: game?.id, image });
  const [commentRatingStats, setCommentRatingStats] = useState({ count: 0, average: 0 });
  const asideRef = useRef(null);
  const [asideStick, setAsideStick] = useState('top');

  // Sağ kolon ekrana sığıyorsa üstten, sığmıyorsa alttan yapışsın (içerik hiç gizlenmesin)
  useEffect(() => {
    const el = asideRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      const headerOffset = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-bar-height')) * 16 || 68;
      const fits = el.offsetHeight + headerOffset + 32 <= window.innerHeight;
      setAsideStick(fits ? 'top' : 'bottom');
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    measure();
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [game?.id, games.length]);

  useEffect(() => {
    if (!fromGuideBar) window.scrollTo(0, 0);
    const loadAllGames = async () => {
      try {
        // Optimize: sadece sidebar/oneri icin gereken alanlar
        const { data: allGames } = await supabase
          .from('games')
          .select('id, slug, name, category, players, difficulty, image, short_description')
          .order('id', { ascending: true });

        if (allGames) {
          const formattedGames = allGames.map(g => ({
            id: g.id,
            slug: g.slug,
            name: g.name,
            category: g.category,
            players: g.players,
            difficulty: g.difficulty,
            image: g.image,
            shortDescription: g.short_description,
          }));
          setGames(formattedGames);
        }
      } catch (error) {
        console.error('Error loading games:', error);
      }
    };
    loadAllGames();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!game?.id) return;

    const loadCommentRatings = async () => {
      const { data } = await supabase
        .from('comments')
        .select('rating')
        .eq('game_id', game.id);

      const ratings = (data || []).filter((c) => c.rating > 0);
      setCommentRatingStats({
        count: ratings.length,
        average: ratings.length
          ? ratings.reduce((sum, c) => sum + c.rating, 0) / ratings.length
          : 0,
      });
    };

    loadCommentRatings();
  }, [game?.id]);

  useEffect(() => {
    if (game) {
      trackGameView(game.name, game.id);
    }
    // Taze veri aynı oyunu yeniler; görüntülenme iki kez sayılmasın.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.id]);

  const aggregateRating = useMemo(() => (
    commentRatingStats.count > 0
      ? { count: commentRatingStats.count, average: commentRatingStats.average }
      : null
  ), [commentRatingStats]);

  const structuredData = useMemo(() => {
    if (!game) return null;
    return buildGameStructuredData(game, { aggregateRating });
  }, [game, aggregateRating]);

  const breadcrumbs = useMemo(() => {
    if (!game) return [];
    return BREADCRUMB_TEMPLATES.gameDetail(game.name, game.category);
  }, [game]);

  const seoMeta = useMemo(() => {
    if (!game) return {};
    return buildGameSeoMeta(game, { aggregateRating });
  }, [game, aggregateRating]);

  const nav = useMemo(() => guideNav(slug), [slug]);
  const guide = getGuide(game?.slug);
  const sections = useMemo(() => {
    if (!game) return [];
    const base = buildGameSections(game);
    if (!guide) return base;
    // Rehber bölümleri sayfada SSS'den önce durur
    const faqAt = base.findIndex((s) => s.id === 'sik-sorulan-sorular');
    const at = faqAt === -1 ? base.length : faqAt;
    return [...base.slice(0, at), ...guide.sections.map((s) => ({ id: s.id, name: s.title })), ...base.slice(at)];
  }, [game, guide]);

  // Menüdeki alt sayfaların kodu hazır beklesin; ilk basışta gecikme olmasın
  useEffect(() => {
    if (nav) import('../GameGuide').catch(() => {});
  }, [nav]);

  if (aliasSlug) {
    return <Navigate to={gamePath(aliasSlug)} replace />;
  }

  if (loading) {
    return (
      <>
        <SEO
          title="Oyun yükleniyor"
          description="Oyun rehberi yükleniyor — Kuralı Ne?"
          url={`/oyun/${slug}`}
        />
        <SkeletonLoader
          type="game-detail"
          top={nav && (
            <>
              <Breadcrumb items={[{ name: 'Tüm Oyunlar', url: '/oyunlar' }, { name: nav.name, url: null }]} className="gd-crumb" />
              <GuideNav nav={nav} />
            </>
          )}
        />
      </>
    );
  }

  if (!game && !notFound) {
    return (
      <LoadErrorState
        message="Oyun rehberi şu anda yüklenemedi."
        onRetry={refetch}
      />
    );
  }

  if (!game) {
    return (
      <ErrorPage
        status={404}
        url={`/oyun/${slug}`}
        title="Oyun Bulunamadı"
        message="Aradığınız oyun rehberi mevcut değil veya kaldırılmış olabilir."
      />
    );
  }

  return (
    <div className={`gd-page${nav ? ' gd-page--guide' : ''}`} data-guide-page={`/oyun/${game.slug}`}>
      <SEO
        title={seoMeta.title}
        description={seoMeta.description}
        keywords={seoMeta.keywords}
        image={seoMeta.image}
        url={seoMeta.url}
        type="article"
        structuredData={structuredData}
        breadcrumbs={breadcrumbs}
        publishedTime={seoMeta.publishedTime}
        modifiedTime={seoMeta.modifiedTime}
        section={seoMeta.section}
        tags={seoMeta.tags}
        noindex={!isPublishableGame(game)}
      />

      <div className="gd-shell">
        <Breadcrumb items={breadcrumbs} className="gd-crumb" />
        <GuideNav nav={nav} />

        <GameHeader
          key={game.id}
          game={game}
          viewCount={viewCount}
          selectedImage={selectedImage}
          setSelectedImage={setSelectedImage}
        />

        <GameInfo game={game} />

        <GameToc sections={sections} variant="inline" />

        <div className="gd-layout">
          <main className="gd-main">
            <GameContent game={game} />
            {guide && <GuideSections sections={guide.sections} />}
            <VideoSection game={game} />
            <GameDigitalSection game={game} />
            <FAQAccordion game={game} />
            <CommentSection
              gameId={game.id}
              gameName={game.name}
              gameSlug={game.slug}
              rules={Array.isArray(game.rules) ? game.rules : []}
            />
          </main>

          <aside ref={asideRef} className={`gd-aside gd-aside--${asideStick}`}>
            <div className="hidden lg:block">
              <GameToc sections={sections} variant="rail" />
            </div>
            <GameSidebar game={game} games={games} />
          </aside>
        </div>
      </div>
    </div>
  );
}

export default GameDetail;
