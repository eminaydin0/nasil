import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { formatNewsPost } from './useNews';
import { storedNewsSlug } from '../constants/newsSlugRedirects';
import { NEWS_PAGE_SELECT, readPageData } from '../lib/pageData';

export function useNewsPost(slug) {
  const [post, setPost] = useState(() => formatNewsPost(readPageData('news', slug)));
  const [loading, setLoading] = useState(() => !post);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);

  const loadPost = useCallback(async () => {
    if (!slug) return;

    // HTML'e gömülü kayıt varsa sayfa dolu kalır; istek başarısız olursa da silinmez.
    const embedded = formatNewsPost(readPageData('news', slug));
    if (embedded) setPost(embedded);
    setLoading(!embedded);
    setError(null);
    setNotFound(false);

    try {
      const fetchBySlug = (value) =>
        supabase
          .from('news_posts')
          .select(NEWS_PAGE_SELECT)
          .eq('slug', value)
          .eq('is_published', true)
          .maybeSingle();

      let { data, error: fetchError } = await fetchBySlug(slug);
      // Ağ / sunucu hatası "haber yok" değildir: bir kez daha dene.
      if (fetchError) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        ({ data, error: fetchError } = await fetchBySlug(slug));
      }
      const stored = storedNewsSlug(slug);
      if (!data && !fetchError && stored !== slug) {
        const fallback = await fetchBySlug(stored);
        data = fallback.data;
        fetchError = fallback.error;
      }

      if (fetchError) throw fetchError;
      if (!data) {
        setNotFound(true);
        setPost(null);
        return;
      }
      setPost(formatNewsPost(data));
    } catch (err) {
      console.error('Error loading news post:', err);
      setError(err.message);
      setPost(embedded);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadPost();
  }, [loadPost]);

  useEffect(() => {
    if (!slug || loading || error || !post) return;

    const key = `news-view-${slug}`;
    if (sessionStorage.getItem(key)) return;

    sessionStorage.setItem(key, '1');
    supabase.rpc('increment_news_view', { post_slug: post.slug || slug }).then(({ error: rpcError }) => {
      if (!rpcError) {
        setPost((prev) =>
          prev ? { ...prev, viewCount: (prev.viewCount || 0) + 1 } : prev
        );
      }
    });
  }, [slug, loading, error, post?.id]);

  return { post, loading, error, notFound, refetch: loadPost };
}
