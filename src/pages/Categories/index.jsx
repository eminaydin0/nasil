import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Filter, ArrowLeft, Eye } from 'lucide-react';
import GameCard from '../../components/home/GameCard';
import SkeletonLoader from '../../components/common/SkeletonLoader';
import SEO from '../../components/common/SEO';
import Breadcrumb, { BREADCRUMB_TEMPLATES } from '../../components/common/Breadcrumb';
import { supabase } from '../../lib/supabase';
import { CATEGORY_NAMES, getCategoryConfig, getCategoryDescription } from '../../constants';
import { useCategories } from '../../hooks/useCategories';
import { useGameStats } from '../../hooks/useGameStats';
import {
  buildCategorySeoMeta,
  buildCategoryStructuredData,
} from '../../lib/seoEngine';
import { categoryToSlug, resolveCategoryName } from '../../utils/categorySlug';

function CategoryPage() {
  const { categoryName } = useParams();
  const navigate = useNavigate();
  const { categories: dbCategories, loading: categoriesLoading } = useCategories();
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);

  const decodedCategoryName = decodeURIComponent(categoryName || '');
  const categoryNames = useMemo(() => {
    const fromDb = dbCategories?.filter((c) => c.isActive !== false).map((c) => c.name) || [];
    return fromDb.length > 0 ? fromDb : CATEGORY_NAMES;
  }, [dbCategories]);
  const resolvedCategoryName = resolveCategoryName(categoryName, categoryNames) || '';
  const displayCategoryName = resolvedCategoryName || decodedCategoryName;
  const gameIds = useMemo(() => games.map((g) => g.id), [games]);
  const { statsMap } = useGameStats(gameIds);

  const waitingForName = !resolvedCategoryName && categoriesLoading;

  // Kategori adına bağlı: kategori listesi sonradan gelince aynı oyunlar ikinci kez yüklenmesin
  useEffect(() => {
    let cancelled = false;

    const loadGames = async () => {
      setLoading(true);
      if (!resolvedCategoryName) {
        // Ad henüz bilinmiyorsa kategori listesini bekle
        setGames([]);
        if (!waitingForName) setLoading(false);
        return;
      }
      try {
        const { data, error } = await supabase
          .from('games')
          .select('id,slug,name,category,players,difficulty,image,short_description,created_at')
          .eq('category', resolvedCategoryName)
          .order('id', { ascending: true });
        if (error) throw error;
        if (cancelled) return;
        setGames(
          data.map((game) => ({
            id: game.id,
            slug: game.slug,
            name: game.name,
            category: game.category,
            players: game.players,
            difficulty: game.difficulty,
            image: game.image,
            shortDescription: game.short_description,
            createdAt: game.created_at,
          }))
        );
      } catch (error) {
        if (cancelled) return;
        console.error('Error loading games:', error);
        setGames([]);
      }
      setLoading(false);
    };

    loadGames();
    return () => {
      cancelled = true;
    };
  }, [resolvedCategoryName, waitingForName]);

  // Eski adresleri (/kategori/Kağıt Oyunları) yeni adrese taşı
  useEffect(() => {
    if (resolvedCategoryName && decodedCategoryName !== categoryToSlug(resolvedCategoryName)) {
      navigate(`/kategori/${categoryToSlug(resolvedCategoryName)}`, { replace: true });
    }
  }, [resolvedCategoryName, decodedCategoryName, navigate]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [categoryName]);

  // "PC Oyunları" zaten tamam; "İç Mekan" → "İç Mekan Oyunları"
  const heading = /oyunlar[ıi]?$/i.test(displayCategoryName) ? displayCategoryName : `${displayCategoryName} Oyunları`;
  const config = getCategoryConfig(displayCategoryName, dbCategories);
  const description = getCategoryDescription(displayCategoryName, dbCategories);
  const IconComponent = config.icon;
  
  // Renk class mapping - Tailwind için
  const colorClasses = {
    green: { bg: 'bg-green-100', text: 'text-green-700', icon: 'text-green-600' },
    blue: { bg: 'bg-blue-100', text: 'text-blue-700', icon: 'text-blue-600' },
    purple: { bg: 'bg-purple-100', text: 'text-purple-700', icon: 'text-purple-600' },
    red: { bg: 'bg-red-100', text: 'text-red-700', icon: 'text-red-600' },
    orange: { bg: 'bg-orange-100', text: 'text-orange-700', icon: 'text-orange-600' },
    indigo: { bg: 'bg-indigo-100', text: 'text-indigo-700', icon: 'text-indigo-600' },
    cyan: { bg: 'bg-cyan-100', text: 'text-cyan-700', icon: 'text-cyan-600' },
    teal: { bg: 'bg-teal-100', text: 'text-teal-700', icon: 'text-teal-600' },
    fuchsia: { bg: 'bg-fuchsia-100', text: 'text-fuchsia-700', icon: 'text-fuchsia-600' },
    gray: { bg: 'bg-warm-100', text: 'text-warm-700', icon: 'text-warm-600' }
  };
  
  const colorClass = colorClasses[config.color] || colorClasses.gray;

  const seoMeta = useMemo(
    () => buildCategorySeoMeta(displayCategoryName, games, { description }),
    [displayCategoryName, games, description]
  );

  const structuredData = useMemo(
    () => buildCategoryStructuredData(displayCategoryName, games),
    [displayCategoryName, games]
  );

  // Breadcrumb
  const breadcrumbs = BREADCRUMB_TEMPLATES.category(displayCategoryName);

  return (
    <div className="min-h-screen bg-cream-50">
      {!loading && (
        <SEO
          title={seoMeta.title}
          description={seoMeta.description}
          keywords={seoMeta.keywords}
          url={seoMeta.url || `/kategori/${categoryName}`}
          structuredData={structuredData}
          breadcrumbs={breadcrumbs}
        />
      )}

      {/* Header Section - GameDetail Style */}
      <div className="bg-white border-b border-warm-200">
        <div className="container mx-auto px-4 py-8 sm:py-12">
          {/* Breadcrumb */}
          <Breadcrumb items={breadcrumbs} className="mb-6" />

          <div className="grid md:grid-cols-3 gap-6">
            {/* Category Icon/Image */}
            <div className="md:col-span-1">
              <div className="aspect-video w-full bg-warm-100 rounded-xl overflow-hidden relative">
                {!categoriesLoading && (
                  <img
                    src={config.image}
                    alt={heading}
                    className="w-full h-full object-cover"
                    width="640"
                    height="360"
                    loading="eager"
                    decoding="async"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent"></div>
                <div className="absolute bottom-4 left-4">
                  <div className={`p-3 ${config.bgColor} rounded-lg backdrop-blur-sm border border-white/20`}>
                    <IconComponent className={colorClass.icon} size={32} aria-hidden="true" />
                  </div>
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="md:col-span-2 flex flex-col justify-center">
              <div className="flex items-center space-x-2 mb-3">
                <span className={`px-3 py-1 ${colorClass.bg} ${colorClass.text} text-xs font-medium rounded-lg`}>
                  {displayCategoryName}
                </span>
                {!loading && (
                  <span className="flex items-center text-warm-500 text-xs">
                    <Eye size={14} className="mr-1" aria-hidden="true" />
                    {games.length} oyun
                  </span>
                )}
              </div>
              <h1 className="mb-2 text-2xl font-bold text-warm-900 sm:text-3xl">{heading}</h1>
              <p className="text-warm-600 text-sm leading-relaxed">{description}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Games Grid - HomePage Style */}
      <div className="container mx-auto px-4 py-8 sm:py-12">
        <div className="mb-6 flex flex-col gap-2 sm:mb-8 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold text-warm-900 sm:text-2xl">
            <Filter className="text-orange-600" aria-hidden="true" />
            {loading ? 'Oyunlar geliyor' : `${games.length} Oyun Listeleniyor`}
          </h2>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <SkeletonLoader key={i} type="game-card" />
            ))}
          </div>
        ) : games.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {games.map(game => {
              const stats = statsMap[game.id];
              return (
                <GameCard
                  key={game.id}
                  game={game}
                  rating={stats?.average || 0}
                  commentCount={stats?.count || 0}
                />
              );
            })}
          </div>
        ) : (
          <div className="text-center py-20 bg-white rounded-2xl border border-warm-100">
            <div className="text-6xl mb-6" role="img" aria-label="Arama">🔍</div>
            <h3 className="text-xl font-bold text-warm-900 mb-2">Oyun bulunamadı</h3>
            <p className="text-warm-500">Bu kategoride henüz oyun eklenmemiş.</p>
            <button
              onClick={() => navigate('/oyunlar')}
              className="mt-6 px-6 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors"
            >
              Tüm Oyunları Gör
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default CategoryPage;
