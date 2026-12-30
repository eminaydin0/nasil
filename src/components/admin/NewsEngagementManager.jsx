import { useState, useEffect, useMemo, useCallback } from 'react';
import { Trash2, ThumbsUp, Loader2, Inbox, Smile, ExternalLink, Newspaper } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useConfirm } from '../ui';
import toast from 'react-hot-toast';
import { NEWS_REACTIONS, aggregateReactionCounts } from '../../constants/newsEngagement';
import {
  AdminToolbar,
  AdminFilterSelect,
  AdminSearchInput,
  AdminTabs,
  AdminTableWrap,
  AdminPagination,
  AdminEmpty,
  AdminBadge,
  AdminIconButton,
  AdminBulkBar,
  AdminBulkButton,
} from './adminUi';
import { usePagination } from './usePagination';

const NEWS_COMMENTS_SEEN_KEY = 'adminNewsCommentsLastSeen';

export function getNewsCommentsLastSeen() {
  try {
    return localStorage.getItem(NEWS_COMMENTS_SEEN_KEY);
  } catch {
    return null;
  }
}

/** Haber yorumları sekmesi açılınca badge sıfırlanır */
export function markNewsCommentsSeen() {
  try {
    localStorage.setItem(NEWS_COMMENTS_SEEN_KEY, new Date().toISOString());
  } catch {
    /* ignore */
  }
}

/** Son görülenden sonraki (veya ilk girişte son 7 gün) haber yorumu sayısı */
export async function fetchRecentNewsCommentCount(days = 7) {
  try {
    const lastSeen = getNewsCommentsLastSeen();
    let query = supabase
      .from('news_comments')
      .select('id', { count: 'exact', head: true });

    if (lastSeen) {
      query = query.gt('created_at', lastSeen);
    } else {
      const since = new Date();
      since.setDate(since.getDate() - days);
      query = query.gte('created_at', since.toISOString());
    }

    const { count, error } = await query;
    if (error) throw error;
    return count || 0;
  } catch {
    return 0;
  }
}

/** Haber yorumları & emoji reaksiyon moderasyonu */
const SORT_OPTIONS = [
  { value: 'newest', label: 'En yeni' },
  { value: 'oldest', label: 'En eski' },
  { value: 'most_likes', label: 'En beğenilen' },
];

const CHECKBOX = 'h-4 w-4 cursor-pointer rounded border-warm-300 align-middle';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const lower = (v) => String(v || '').toLocaleLowerCase('tr-TR');

function NewsEngagementManager({ onSeen }) {
  const confirm = useConfirm();
  const [activeView, setActiveView] = useState('comments');
  const [comments, setComments] = useState([]);
  const [reactions, setReactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState(() => new Set());
  const [selected, setSelected] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  // Sayfa açılmadan önceki "son görülme": bundan sonra gelen yorumlar "Yeni" etiketi alır
  const [prevSeen] = useState(() => getNewsCommentsLastSeen());

  const loadData = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true);
    try {
      const [commentsRes, postsRes, reactionsRes] = await Promise.all([
        supabase
          .from('news_comments')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('news_posts')
          .select('id, slug, title, is_published')
          .order('title'),
        supabase.from('news_reactions').select('news_post_id, emoji'),
      ]);

      if (commentsRes.error) throw commentsRes.error;
      if (postsRes.error) throw postsRes.error;
      if (reactionsRes.error) throw reactionsRes.error;

      const postsMap = Object.fromEntries((postsRes.data || []).map((p) => [p.id, p]));

      setComments(
        (commentsRes.data || []).map((c) => ({
          id: c.id,
          name: c.author_name,
          content: c.content,
          likes: c.likes || 0,
          createdAt: c.created_at,
          postId: c.news_post_id,
          postTitle: postsMap[c.news_post_id]?.title || 'Silinmiş haber',
          postSlug: postsMap[c.news_post_id]?.slug,
          isPublished: postsMap[c.news_post_id]?.is_published,
          avatarUrl: c.avatar_url,
        }))
      );

      const reactionGroups = {};
      (reactionsRes.data || []).forEach((r) => {
        if (!reactionGroups[r.news_post_id]) {
          reactionGroups[r.news_post_id] = [];
        }
        reactionGroups[r.news_post_id].push({ emoji: r.emoji });
      });

      setReactions(
        Object.entries(reactionGroups)
          .map(([postId, rows]) => {
            const post = postsMap[Number(postId)];
            const counts = aggregateReactionCounts(rows);
            const total = Object.values(counts).reduce((s, n) => s + n, 0);
            return {
              postId: Number(postId),
              postTitle: post?.title || 'Silinmiş haber',
              postSlug: post?.slug,
              isPublished: post?.is_published,
              counts,
              total,
            };
          })
          .sort((a, b) => b.total - a.total)
      );
    } catch (err) {
      console.error('Error loading news engagement:', err);
      toast.error('Haber etkileşimleri yüklenemedi');
      setComments([]);
      setReactions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    markNewsCommentsSeen();
    onSeen?.();
    loadData();

    const channel = supabase
      .channel('admin-news-engagement')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'news_comments' },
        () => {
          markNewsCommentsSeen();
          onSeen?.();
          loadData({ quiet: true });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'news_reactions' },
        () => loadData({ quiet: true })
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadData, onSeen]);

  // Filtre listesi: yalnız yorumu olan haberler, yorum sayısıyla
  const postOptions = useMemo(() => {
    const map = new Map();
    comments.forEach((c) => {
      const cur = map.get(c.postId) || { id: c.postId, title: c.postTitle, count: 0 };
      cur.count += 1;
      map.set(c.postId, cur);
    });
    return [...map.values()].sort((a, b) => b.count - a.count);
  }, [comments]);

  const filteredComments = useMemo(() => {
    let list = [...comments];
    if (selectedPost !== 'all') {
      list = list.filter((c) => String(c.postId) === selectedPost);
    }
    const q = lower(search.trim());
    if (q) {
      list = list.filter((c) => lower(c.name).includes(q) || lower(c.content).includes(q) || lower(c.postTitle).includes(q));
    }
    switch (sortBy) {
      case 'oldest':
        list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        break;
      case 'most_likes':
        list.sort((a, b) => b.likes - a.likes);
        break;
      case 'newest':
      default:
        list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    return list;
  }, [comments, selectedPost, sortBy, search]);

  const filteredReactions = useMemo(() => {
    const q = lower(search.trim());
    return q ? reactions.filter((r) => lower(r.postTitle).includes(q) || lower(r.postSlug).includes(q)) : reactions;
  }, [reactions, search]);

  const commentsPager = usePagination(filteredComments, { resetKey: `${search}|${selectedPost}|${sortBy}` });
  const reactionsPager = usePagination(filteredReactions, { resetKey: search });

  const isNew = useCallback(
    (c) => {
      const t = new Date(c.createdAt).getTime();
      if (prevSeen) return t > new Date(prevSeen).getTime();
      return Date.now() - t < 7 * 24 * 60 * 60 * 1000;
    },
    [prevSeen]
  );

  const handleDelete = async (commentId) => {
    const ok = await confirm({
      type: 'danger',
      title: 'Yorumu sil',
      description: 'Bu haber yorumu kalıcı olarak silinecek.',
      confirmText: 'Sil',
      cancelText: 'Vazgeç',
    });
    if (!ok) return;

    try {
      const { data, error } = await supabase.from('news_comments').delete().eq('id', commentId).select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Hiçbir satır silinmedi');
      toast.success('Yorum silindi');
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(commentId);
        return next;
      });
      loadData();
    } catch (err) {
      console.error(err);
      toast.error('Yorum silinemedi');
    }
  };

  const handleBulkDelete = async () => {
    const ids = [...selected];
    if (!ids.length) return;
    const ok = await confirm({
      type: 'danger',
      title: 'Yorumları sil',
      description: `${ids.length} yorum kalıcı olarak silinecek.`,
      confirmText: 'Sil',
      cancelText: 'Vazgeç',
    });
    if (!ok) return;
    setBulkBusy(true);
    try {
      const { data, error } = await supabase.from('news_comments').delete().in('id', ids).select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('Hiçbir satır silinmedi');
      toast.success(`${data.length} yorum silindi`);
      setSelected(new Set());
      loadData();
    } catch (err) {
      console.error(err);
      toast.error('Yorumlar silinemedi');
    } finally {
      setBulkBusy(false);
    }
  };

  const toggleSet = (setter) => (id, on) =>
    setter((prev) => {
      const next = new Set(prev);
      if (on ?? !next.has(id)) next.add(id);
      else next.delete(id);
      return next;
    });
  const toggleRow = toggleSet(setSelected);
  const toggleExpanded = toggleSet(setExpanded);

  const pageIds = commentsPager.items.map((c) => c.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const someOnPage = pageIds.some((id) => selected.has(id));
  const togglePage = (on) =>
    setSelected((prev) => {
      const next = new Set(prev);
      pageIds.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });

  const totalComments = comments.length;
  const totalReactions = reactions.reduce((s, r) => s + r.total, 0);
  const isComments = activeView === 'comments';

  const hasActiveFilters = Boolean(search) || (isComments && (selectedPost !== 'all' || sortBy !== 'newest'));
  const clearFilters = () => {
    setSearch('');
    setSelectedPost('all');
    setSortBy('newest');
  };

  const switchView = (view) => {
    setActiveView(view);
    setSearch('');
  };

  const noResults = (
    <div className="py-10 text-center">
      <p className="text-[13px] font-semibold text-charcoal-900">Aramaya uygun sonuç yok</p>
      <button type="button" onClick={clearFilters} className="mt-1 text-xs font-semibold text-orange-600 hover:underline">
        Filtreleri temizle
      </button>
    </div>
  );

  return (
    <div className="space-y-3">
      <AdminToolbar
        search={
          <AdminSearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isComments ? 'Yorum, yazar veya haber ara…' : 'Haber başlığı ara…'}
          />
        }
        filters={
          <>
            <AdminTabs
              value={activeView}
              onChange={switchView}
              tabs={[
                { id: 'comments', label: 'Yorumlar', count: totalComments },
                { id: 'reactions', label: 'Reaksiyonlar', count: totalReactions },
              ]}
            />
            {isComments && (
              <>
                <AdminFilterSelect
                  value={selectedPost}
                  onChange={(e) => setSelectedPost(e.target.value)}
                  aria-label="Haber filtresi"
                  className="sm:max-w-[16rem]"
                >
                  <option value="all">Tüm haberler</option>
                  {postOptions.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.title} ({p.count})
                    </option>
                  ))}
                </AdminFilterSelect>
                <AdminFilterSelect
                  value={sortBy === 'newest' ? 'all' : sortBy}
                  onChange={(e) => setSortBy(e.target.value === 'all' ? 'newest' : e.target.value)}
                  aria-label="Sıralama"
                >
                  {SORT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value === 'newest' ? 'all' : o.value}>
                      {o.label}
                    </option>
                  ))}
                </AdminFilterSelect>
              </>
            )}
          </>
        }
        onClear={clearFilters}
        hasActiveFilters={hasActiveFilters}
        resultCount={hasActiveFilters ? (isComments ? filteredComments.length : filteredReactions.length) : null}
      />

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin text-orange-500" size={24} />
        </div>
      ) : isComments ? (
        comments.length === 0 ? (
          <AdminEmpty icon={Inbox} title="Henüz haber yorumu yok" description="Okuyucular haberlere yorum yaptıkça burada listelenir." />
        ) : (
          <AdminTableWrap footer={<AdminPagination {...commentsPager} />}>
            <table className="sm:min-w-[560px]">
              <thead>
                <tr>
                  <th className="w-9 !pr-0">
                    <input
                      type="checkbox"
                      checked={allOnPage}
                      ref={(el) => {
                        if (el) el.indeterminate = someOnPage && !allOnPage;
                      }}
                      onChange={(e) => togglePage(e.target.checked)}
                      className={CHECKBOX}
                      aria-label="Bu sayfadakileri seç"
                      title="Bu sayfadakileri seç"
                    />
                  </th>
                  <th>Yorum</th>
                  <th className="hidden lg:table-cell">Haber</th>
                  <th className="text-right">Beğeni</th>
                  <th className="text-right">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {commentsPager.items.length === 0 ? (
                  <tr>
                    <td colSpan={5}>{noResults}</td>
                  </tr>
                ) : (
                  commentsPager.items.map((c) => {
                    const open = expanded.has(c.id);
                    const long = (c.content || '').length > 160 || (c.content || '').includes('\n');
                    const isSelected = selected.has(c.id);
                    return (
                      <tr key={c.id} data-selected={isSelected} className="align-top">
                        <td className="!pr-0 !align-top">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => toggleRow(c.id, e.target.checked)}
                            className={`${CHECKBOX} mt-0.5`}
                            aria-label={`${c.name} yorumunu seç`}
                          />
                        </td>
                        <td className="w-full max-w-0 !align-top">
                          <div className="flex min-w-0 items-center gap-1.5 text-xs">
                            {c.avatarUrl ? (
                              <img src={c.avatarUrl} alt="" width="20" height="20" loading="lazy" className="h-5 w-5 shrink-0 rounded-full object-cover" />
                            ) : (
                              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-warm-100 text-[10px] font-bold uppercase text-warm-600">
                                {(c.name || '?').charAt(0)}
                              </span>
                            )}
                            <span className="max-w-[12rem] shrink-0 truncate font-semibold text-charcoal-900">{c.name || 'Anonim'}</span>
                            <span className="shrink-0 text-warm-400">·</span>
                            <span className="min-w-0 truncate whitespace-nowrap text-warm-500">{formatDate(c.createdAt)}</span>
                            {isNew(c) && (
                              <AdminBadge tone="orange" className="shrink-0">
                                Yeni
                              </AdminBadge>
                            )}
                          </div>
                          <p
                            className={`mt-1 text-[13px] leading-relaxed text-warm-800 ${open ? 'whitespace-pre-wrap break-words' : 'line-clamp-2'}`}
                          >
                            {c.content}
                          </p>
                          {long && (
                            <button
                              type="button"
                              onClick={() => toggleExpanded(c.id)}
                              className="mt-0.5 text-xs font-semibold text-orange-600 hover:underline"
                            >
                              {open ? 'Daralt' : 'Tamamını göster'}
                            </button>
                          )}
                          <p className="mt-1 flex min-w-0 items-center gap-1 text-xs text-warm-500 lg:hidden">
                            <Newspaper size={11} className="shrink-0" />
                            <span className="truncate">{c.postTitle}</span>
                          </p>
                        </td>
                        <td className="hidden max-w-[16rem] !align-top lg:table-cell">
                          <button
                            type="button"
                            onClick={() => setSelectedPost(String(c.postId))}
                            title="Bu haberin yorumlarını göster"
                            className="block max-w-full truncate text-left text-xs font-semibold text-warm-700 hover:text-orange-600"
                          >
                            {c.postTitle}
                          </button>
                          {c.postSlug && !c.isPublished && <AdminBadge className="mt-1">Taslak</AdminBadge>}
                        </td>
                        <td className="whitespace-nowrap text-right !align-top tabular-nums">
                          {c.likes > 0 ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <ThumbsUp size={12} /> {c.likes}
                            </span>
                          ) : (
                            <span className="text-xs text-warm-400">—</span>
                          )}
                        </td>
                        <td className="!align-top">
                          <div className="-my-1 flex justify-end gap-0.5">
                            {c.postSlug && c.isPublished ? (
                              <AdminIconButton icon={ExternalLink} label="Haberi aç" to={`/haberler/${c.postSlug}`} />
                            ) : (
                              <AdminIconButton icon={ExternalLink} label="Haber yayında değil" disabled />
                            )}
                            <AdminIconButton icon={Trash2} label="Yorumu sil" tone="danger" onClick={() => handleDelete(c.id)} />
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </AdminTableWrap>
        )
      ) : reactions.length === 0 ? (
        <AdminEmpty icon={Smile} title="Henüz emoji reaksiyonu yok" description="Okuyucular haberlere emoji bıraktıkça burada toplanır." />
      ) : (
        <AdminTableWrap footer={<AdminPagination {...reactionsPager} />}>
          <table className="min-w-[640px]">
            <thead>
              <tr>
                <th>Haber</th>
                {NEWS_REACTIONS.map((r) => (
                  <th key={r.emoji} className="w-14 !px-1 text-center" title={r.label}>
                    <span className="text-sm normal-case">{r.emoji}</span>
                  </th>
                ))}
                <th className="text-right">Toplam</th>
                <th className="w-12" aria-label="İşlem" />
              </tr>
            </thead>
            <tbody>
              {reactionsPager.items.length === 0 ? (
                <tr>
                  <td colSpan={NEWS_REACTIONS.length + 3}>{noResults}</td>
                </tr>
              ) : (
                reactionsPager.items.map((row) => (
                  <tr key={row.postId}>
                    <td className="w-full max-w-0">
                      <p className="truncate font-semibold text-charcoal-900" title={row.postTitle}>
                        {row.postTitle}
                      </p>
                      {row.postSlug && <p className="truncate text-xs text-warm-500">/haberler/{row.postSlug}</p>}
                    </td>
                    {NEWS_REACTIONS.map((r) => (
                      <td key={r.emoji} className="!px-1 text-center tabular-nums">
                        {row.counts[r.emoji] ? (
                          <span className="font-semibold text-warm-800">{row.counts[r.emoji]}</span>
                        ) : (
                          <span className="text-warm-300">—</span>
                        )}
                      </td>
                    ))}
                    <td className="text-right">
                      <AdminBadge tone="orange" className="tabular-nums">
                        {row.total}
                      </AdminBadge>
                    </td>
                    <td>
                      <div className="flex justify-end">
                        {row.postSlug && row.isPublished ? (
                          <AdminIconButton icon={ExternalLink} label="Haberi aç" to={`/haberler/${row.postSlug}`} />
                        ) : (
                          <AdminIconButton icon={ExternalLink} label="Haber yayında değil" disabled />
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </AdminTableWrap>
      )}

      {isComments && (
        <AdminBulkBar count={selected.size} onClear={() => setSelected(new Set())}>
          <AdminBulkButton icon={Trash2} tone="danger" onClick={handleBulkDelete} disabled={bulkBusy}>
            Sil
          </AdminBulkButton>
        </AdminBulkBar>
      )}
    </div>
  );
}

export default NewsEngagementManager;

export async function fetchNewsDashboardStats() {
  try {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    const [postsRes, commentsRes, commentCountRes] = await Promise.all([
      supabase
        .from('news_posts')
        .select('id, slug, title, is_published, is_featured, view_count, published_at, created_at')
        .order('view_count', { ascending: false }),
      supabase
        .from('news_comments')
        .select('id, author_name, content, likes, created_at, news_post_id')
        .order('created_at', { ascending: false })
        .limit(5),
      supabase.from('news_comments').select('id', { count: 'exact', head: true }),
    ]);

    if (postsRes.error) throw postsRes.error;

    const posts = postsRes.data || [];
    const published = posts.filter((p) => p.is_published);
    const drafts = posts.filter((p) => !p.is_published);
    const totalViews = posts.reduce((s, p) => s + (p.view_count || 0), 0);
    const viewsLast7Days = published.filter((p) => {
      const d = new Date(p.published_at || p.created_at);
      return d >= weekAgo;
    }).length;

    const topPosts = [...published].sort((a, b) => (b.view_count || 0) - (a.view_count || 0)).slice(0, 5);

    const postTitles = Object.fromEntries(posts.map((p) => [p.id, p.title]));

    return {
      total: posts.length,
      published: published.length,
      drafts: drafts.length,
      featured: posts.filter((p) => p.is_featured).length,
      totalViews,
      recentlyPublished: viewsLast7Days,
      topPosts,
      recentComments: (commentsRes.data || []).map((c) => ({
        id: c.id,
        name: c.author_name,
        content:
          c.content?.substring(0, 80) + (c.content?.length > 80 ? '…' : ''),
        likes: c.likes || 0,
        postTitle: postTitles[c.news_post_id] || 'Haber',
        date: new Date(c.created_at).toLocaleDateString('tr-TR'),
        createdAt: c.created_at,
      })),
      commentCount: commentCountRes.count || 0,
    };
  } catch (err) {
    console.error('fetchNewsDashboardStats:', err);
    return null;
  }
}
