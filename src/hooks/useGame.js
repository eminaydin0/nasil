import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { findSlugAlias } from '../utils/gameSlugAlias';
import { GAME_PAGE_SELECT, readPageData } from '../lib/pageData';
import { peekGame } from '../lib/cinema';

// Sayfa HTML'ine gömülü kayıt ya da karta gelindiğinde önden getirilmiş kayıt
const readyRow = (slug) => readPageData('game', slug) || peekGame(slug);

function formatGame(gameData) {
  if (!gameData) return null;
  return {
    id: gameData.id,
    slug: gameData.slug,
    name: gameData.name,
    category: gameData.category,
    players: gameData.players,
    difficulty: gameData.difficulty,
    image: gameData.image,
    gallery: gameData.gallery ? gameData.gallery.map(item => item.image_url) : [],
    shortDescription: gameData.short_description,
    description: gameData.description,
    rules: Array.isArray(gameData.rules) ? gameData.rules : [],
    tips: Array.isArray(gameData.tips) ? gameData.tips : [],
    videoUrl: gameData.video_url || null,
    videoTitle: gameData.video_title || null,
    playTimeMinutes: gameData.play_time_minutes || null,
    faq: Array.isArray(gameData.faq) ? gameData.faq : [],
    digitalInfo: gameData.digital_info || null,
    createdAt: gameData.created_at,
    updatedAt: gameData.updated_at,
  };
}

export function useGame(slug) {
  const [game, setGame] = useState(() => formatGame(readyRow(slug)));
  const [loading, setLoading] = useState(() => !game);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [aliasSlug, setAliasSlug] = useState(null);
  const [viewCount, setViewCount] = useState(0);

  const loadGame = async () => {
    if (!slug) return;
    
    // HTML'e gömülü kayıt varsa sayfa dolu kalır; istek başarısız olursa da silinmez.
    const embedded = formatGame(readyRow(slug));
    if (embedded) setGame(embedded);
    setLoading(!embedded);
    setError(null);
    setNotFound(false);
    setAliasSlug(null);
    setViewCount(0);
    
    try {
      const fetchGame = () =>
        supabase
          .from('games')
          .select(GAME_PAGE_SELECT)
          .eq('slug', slug)
          .maybeSingle();

      // Ağ / sunucu hatası "oyun yok" değildir: bir kez daha dene.
      let { data: gameData, error: gameError } = await fetchGame();
      if (gameError) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        ({ data: gameData, error: gameError } = await fetchGame());
      }

      if (gameError) throw gameError;
      if (!gameData) {
        // Eski Türkçe karakterli slug (ör. site içi eski link): kayıtlı karşılığına yönlendir.
        const { data: slugRows } = await supabase.from('games').select('slug');
        const alias = findSlugAlias(slug, (slugRows || []).map((row) => row.slug));
        if (alias) {
          setAliasSlug(alias);
          return;
        }
        setNotFound(true);
        setGame(null);
        return;
      }
      
      const foundGame = formatGame(gameData);
      
      setGame(foundGame);
      await updateViewCount(gameData.id);
    } catch (err) {
      console.error('Error loading game:', err);
      setError(err.message);
      setGame(embedded);
    } finally {
      setTimeout(() => setLoading(false), 300);
    }
  };

  const updateViewCount = async (gameId) => {
    try {
      const { data: existingView } = await supabase
        .from('game_views')
        .select('view_count')
        .eq('game_id', gameId)
        .single();
      
      if (existingView) {
        const { data, error } = await supabase
          .from('game_views')
          .update({ view_count: existingView.view_count + 1 })
          .eq('game_id', gameId)
          .select()
          .single();
        
        if (!error && data) {
          setViewCount(data.view_count);
        }
      } else {
        const { data, error } = await supabase
          .from('game_views')
          .insert([{ game_id: gameId, view_count: 1 }])
          .select()
          .single();
        
        if (!error && data) {
          setViewCount(data.view_count);
        }
      }
    } catch (err) {
      console.error('Error updating view count:', err);
    }
  };

  useEffect(() => {
    loadGame();
  }, [slug]);

  // Adres değişti ama durum daha eski oyunda: hazır kayıt varsa hemen onu göster, yoksa yükleniyor say.
  const stale = Boolean(game && game.slug !== slug);
  const shown = useMemo(() => (stale ? formatGame(readyRow(slug)) : game), [stale, game, slug]);

  return {
    game: shown,
    loading: stale ? !shown : loading && !shown,
    error,
    notFound: stale ? false : notFound,
    aliasSlug,
    viewCount: stale ? 0 : viewCount,
    refetch: loadGame,
  };
}
