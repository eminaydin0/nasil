import { useState, useEffect, useMemo } from 'react';
import {
  MessageCircle,
  Trash2,
  ThumbsUp,
  Star,
  Loader2,
  Inbox,
  ChevronDown,
  Home,
  ArrowUpDown,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useConfirm } from '../ui';
import toast from 'react-hot-toast';
import {
  AdminToolbar,
  AdminFilterSelect,
  AdminSearchInput,
  AdminTableWrap,
  AdminPagination,
  AdminEmpty,
  AdminBadge,
  AdminIconButton,
} from './adminUi';
import { usePagination } from './usePagination';

const SORT_OPTIONS = [
  { value: 'newest', label: 'En Yeni' },
  { value: 'oldest', label: 'En Eski' },
  { value: 'most_likes', label: 'En Beğenilen' },
  { value: 'highest_rating', label: 'En Yüksek Puan' },
  { value: 'lowest_rating', label: 'En Düşük Puan' },
];

const VISIBILITY_OPTIONS = [
  { value: 'all', label: 'Tüm yorumlar' },
  { value: 'testimonial', label: 'Ana Sayfada Olanlar' },
  { value: 'replied', label: 'Yanıtı olanlar' },
];

const ratingTone = (r) => (r >= 4 ? 'green' : r === 3 ? 'amber' : r > 0 ? 'red' : 'gray');

/** Sıralama seçici — filtre gibi turuncu yanmaz, ama aynı ölçüde durur. */
function SortSelect({ value, onChange, children }) {
  return (
    <div className="relative min-w-[9rem] flex-1 sm:flex-none">
      <ArrowUpDown size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-warm-400" />
      <select
        value={value}
        onChange={onChange}
        aria-label="Sıralama"
        className="h-9 w-full appearance-none rounded-lg border border-warm-200 bg-white pl-8 pr-7 text-[13px] font-semibold text-charcoal-900 transition-colors hover:border-warm-300 focus:outline-none"
      >
        {children}
      </select>
      <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-warm-400" />
    </div>
  );
}

function MiniAvatar({ src, name, size = 'h-8 w-8 text-xs' }) {
  if (src) {
    return (
      <img
        width="32"
        height="32"
        src={src}
        alt={name || ''}
        loading="lazy"
        className={`${size} shrink-0 rounded-full object-cover ring-1 ring-warm-200`}
      />
    );
  }
  return (
    <span className={`${size} grid shrink-0 place-items-center rounded-full bg-orange-100 font-bold text-orange-700`}>
      {(name?.charAt(0) || '?').toUpperCase()}
    </span>
  );
}

function CommentsManager({ games }) {
  const [allComments, setAllComments] = useState([]);
  const [selectedGame, setSelectedGame] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [visibility, setVisibility] = useState('all');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const confirm = useConfirm();

  const countReplies = (replies) => {
    let count = replies.length;
    replies.forEach((reply) => {
      if (reply.replies && reply.replies.length > 0) {
        count += countReplies(reply.replies);
      }
    });
    return count;
  };

  const loadAllComments = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('comments')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const formattedComments = data.map((comment) => {
        const game = games.find((g) => g.id === comment.game_id);
        return {
          id: comment.id,
          name: comment.author_name,
          comment: comment.content,
          rating: comment.rating,
          likes: comment.likes || 0,
          replies: comment.replies || [],
          isTestimonial: comment.is_testimonial || false,
          createdAt: comment.created_at,
          date: new Date(comment.created_at).toLocaleDateString('tr-TR'),
          gameId: comment.game_id,
          gameName: game?.name || 'Bilinmeyen Oyun',
          totalReplies: countReplies(comment.replies || []),
          avatarUrl: comment.avatar_url,
        };
      });

      setAllComments(formattedComments);
    } catch (error) {
      console.error('Error loading comments from Supabase:', error);
      setAllComments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (games.length > 0) {
      loadAllComments();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [games]);

  const handleDeleteComment = async (commentId) => {
    const ok = await confirm({
      type: 'danger',
      title: 'Yorumu sil',
      description: 'Bu yorum ve tüm yanıtları kalıcı olarak silinecek. Bu işlem geri alınamaz.',
      confirmText: 'Evet, Sil',
      cancelText: 'Vazgeç',
    });
    if (!ok) return;
    try {
      const { data, error } = await supabase.from('comments').delete().eq('id', commentId).select('id');
      if (error) throw error;
      // Yetki yoksa veritabanı hata vermez, sessizce hiçbir satırı silmez
      if (!data?.length) throw new Error('Hiçbir satır silinmedi');
      toast.success('Yorum silindi');
      loadAllComments();
    } catch (error) {
      console.error('Error deleting comment from Supabase:', error);
      // 23503: başka bir tablo bu yoruma bağlı (supabase/fix-comment-delete.sql)
      toast.error(error?.code === '23503' ? 'Bu yorumda üye beğenisi var, veritabanı silmeye izin vermiyor.' : 'Yorum silinemedi');
    }
  };

  const handleDeleteReply = async (commentId, replyId) => {
    const ok = await confirm({
      type: 'danger',
      title: 'Yanıtı sil',
      description: 'Bu yanıt kalıcı olarak silinecek.',
      confirmText: 'Evet, Sil',
      cancelText: 'Vazgeç',
    });
    if (!ok) return;
    try {
      const { data: comment, error: fetchError } = await supabase
        .from('comments')
        .select('replies')
        .eq('id', commentId)
        .single();

      if (fetchError) throw fetchError;

      const deleteReplyRecursive = (replies) => {
        return replies.filter((r) => {
          if (r.id === replyId) return false;
          if (r.replies && r.replies.length > 0) {
            r.replies = deleteReplyRecursive(r.replies);
          }
          return true;
        });
      };

      const updatedReplies = deleteReplyRecursive(comment.replies || []);

      const { error: updateError } = await supabase
        .from('comments')
        .update({ replies: updatedReplies })
        .eq('id', commentId);

      if (updateError) throw updateError;
      toast.success('Yanıt silindi');
      loadAllComments();
    } catch (error) {
      console.error('Error deleting reply from Supabase:', error);
      toast.error('Yanıt silinemedi');
    }
  };

  const handleToggleTestimonial = async (commentId, isTestimonial) => {
    try {
      const { error } = await supabase
        .from('comments')
        .update({ is_testimonial: isTestimonial })
        .eq('id', commentId);

      if (error) throw error;
      toast.success(isTestimonial ? 'Yorum ana sayfaya eklendi' : 'Yorum ana sayfadan kaldırıldı');
      loadAllComments();
    } catch (error) {
      console.error('Error updating testimonial in Supabase:', error);
      toast.error('Değişiklik kaydedilemedi');
    }
  };

  const filteredComments = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');
    let list = allComments.filter((c) => {
      if (selectedGame !== 'all' && c.gameId !== parseInt(selectedGame)) return false;
      if (ratingFilter !== 'all' && (c.rating || 0) !== Number(ratingFilter)) return false;
      if (visibility === 'testimonial' && !c.isTestimonial) return false;
      if (visibility === 'replied' && !c.totalReplies) return false;
      if (!q) return true;
      return (
        c.name?.toLocaleLowerCase('tr-TR').includes(q) ||
        c.comment?.toLocaleLowerCase('tr-TR').includes(q) ||
        c.gameName?.toLocaleLowerCase('tr-TR').includes(q)
      );
    });

    switch (sortBy) {
      case 'newest':
        list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        break;
      case 'oldest':
        list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        break;
      case 'most_likes':
        list.sort((a, b) => (b.likes || 0) - (a.likes || 0));
        break;
      case 'highest_rating':
        list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        break;
      case 'lowest_rating':
        list.sort((a, b) => (a.rating || 0) - (b.rating || 0));
        break;
      default:
        break;
    }
    return list;
  }, [allComments, selectedGame, sortBy, ratingFilter, visibility, search]);

  const pager = usePagination(filteredComments, {
    resetKey: `${search}|${selectedGame}|${ratingFilter}|${visibility}|${sortBy}`,
  });

  const getCommentCountByGame = (gameId) => {
    return allComments.filter((c) => c.gameId === gameId).length;
  };

  const ratingCounts = useMemo(() => {
    const out = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    allComments.forEach((c) => {
      if (out[c.rating] != null) out[c.rating] += 1;
    });
    return out;
  }, [allComments]);

  const hasActiveFilters =
    Boolean(search) || selectedGame !== 'all' || ratingFilter !== 'all' || visibility !== 'all';

  const clearFilters = () => {
    setSearch('');
    setSelectedGame('all');
    setRatingFilter('all');
    setVisibility('all');
  };

  const toggleExpanded = (id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-3">
      <AdminToolbar
        search={
          <AdminSearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Yazar, yorum veya oyun ara..."
          />
        }
        filters={
          <>
            <AdminFilterSelect
              value={selectedGame}
              onChange={(e) => setSelectedGame(e.target.value)}
              aria-label="Oyun filtresi"
              className="sm:max-w-[14rem]"
            >
              <option value="all">Tüm Oyunlar ({allComments.length})</option>
              {games.map((game) => {
                const count = getCommentCountByGame(game.id);
                return count > 0 ? (
                  <option key={game.id} value={game.id}>
                    {game.name} ({count})
                  </option>
                ) : null;
              })}
            </AdminFilterSelect>
            <AdminFilterSelect
              value={ratingFilter}
              onChange={(e) => setRatingFilter(e.target.value)}
              aria-label="Puan filtresi"
            >
              <option value="all">Tüm puanlar</option>
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={r}>
                  {'★'.repeat(r)} ({ratingCounts[r]})
                </option>
              ))}
            </AdminFilterSelect>
            <AdminFilterSelect
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
              aria-label="Görünürlük filtresi"
            >
              {VISIBILITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </AdminFilterSelect>
            <SortSelect value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </SortSelect>
          </>
        }
        onClear={clearFilters}
        hasActiveFilters={hasActiveFilters}
        resultCount={loading ? null : filteredComments.length}
      />

      {loading ? (
        <div className="flex h-48 items-center justify-center rounded-2xl border border-warm-200/70 bg-white">
          <Loader2 size={22} className="animate-spin text-orange-500" />
        </div>
      ) : filteredComments.length === 0 ? (
        <AdminEmpty
          icon={Inbox}
          title={
            hasActiveFilters
              ? visibility === 'testimonial'
                ? 'Ana sayfada gösterilen yorum yok'
                : 'Sonuç bulunamadı'
              : 'Henüz yorum yok'
          }
          description={
            hasActiveFilters ? 'Filtreleri değiştirip tekrar deneyin.' : 'Yorumlar geldikçe burada listelenecek.'
          }
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="h-8 rounded-lg border border-warm-200 bg-white px-3 text-[13px] font-semibold text-charcoal-900 hover:bg-warm-50"
              >
                Filtreleri temizle
              </button>
            ) : null
          }
        />
      ) : (
        <AdminTableWrap footer={<AdminPagination {...pager} />}>
          <ul className="divide-y divide-warm-100">
            {pager.items.map((comment) => {
              const isOpen = expanded.has(comment.id);
              return (
                <li key={`${comment.gameId}-${comment.id}`} className="px-3 py-2 transition-colors hover:bg-[#fbfaf8]">
                  <div className="flex items-start gap-3">
                    <MiniAvatar src={comment.avatarUrl} name={comment.name} />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
                        <span className="font-semibold text-charcoal-900">{comment.name}</span>
                        <span className="text-[11px] tabular-nums text-warm-500">{comment.date}</span>
                        <AdminBadge tone="orange" className="max-w-[12rem] truncate">
                          {comment.gameName}
                        </AdminBadge>
                        <AdminBadge tone={ratingTone(comment.rating)}>
                          <Star size={10} className="fill-current" />
                          {comment.rating || '—'}
                        </AdminBadge>
                        {comment.isTestimonial && (
                          <AdminBadge tone="green" dot>
                            Ana sayfada
                          </AdminBadge>
                        )}
                        <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-warm-500" title={`${comment.likes} beğeni`}>
                          <ThumbsUp size={11} />
                          {comment.likes}
                        </span>
                        {comment.totalReplies > 0 && (
                          <button
                            type="button"
                            onClick={() => toggleExpanded(comment.id)}
                            aria-expanded={isOpen}
                            className="inline-flex items-center gap-1 rounded text-[11px] font-semibold text-orange-700 hover:text-orange-800"
                          >
                            <MessageCircle size={11} />
                            {comment.totalReplies} yanıt
                            <ChevronDown size={11} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                          </button>
                        )}
                      </div>

                      <p className="mt-0.5 text-[13px] leading-snug text-warm-700">{comment.comment}</p>

                      {isOpen && comment.replies && comment.replies.length > 0 && (
                        <div className="mt-2 space-y-1.5 border-l-2 border-warm-200 pl-3">
                          {comment.replies.map((reply) => (
                            <ReplyDisplay
                              key={reply.id}
                              reply={reply}
                              commentId={comment.id}
                              onDelete={handleDeleteReply}
                              depth={0}
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <AdminIconButton
                        icon={Home}
                        label={comment.isTestimonial ? 'Ana Sayfadan Kaldır' : 'Ana Sayfada Göster'}
                        tone="success"
                        active={comment.isTestimonial}
                        onClick={() => handleToggleTestimonial(comment.id, !comment.isTestimonial)}
                      />
                      <AdminIconButton
                        icon={Trash2}
                        label="Yorumu Sil"
                        tone="danger"
                        onClick={() => handleDeleteComment(comment.id)}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </AdminTableWrap>
      )}
    </div>
  );
}

function ReplyDisplay({ reply, commentId, onDelete, depth }) {
  return (
    <div className={`space-y-1.5 ${depth > 0 ? 'ml-3' : ''}`}>
      <div className="group/reply flex items-start gap-2 rounded-lg bg-[#faf9f7] px-2.5 py-1.5">
        <MiniAvatar src={reply.avatar} name={reply.name} size="h-5 w-5 text-[9px]" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 text-xs">
            <span className="font-semibold text-charcoal-900">{reply.name}</span>
            <span className="text-[10px] tabular-nums text-warm-500">
              {reply.date} {reply.time}
            </span>
            <span className="inline-flex items-center gap-0.5 text-[10px] text-warm-500">
              <ThumbsUp size={10} />
              {reply.likes || 0}
            </span>
          </div>
          <p className="text-xs leading-snug text-warm-700">{reply.text}</p>
        </div>
        <AdminIconButton
          icon={Trash2}
          label="Yanıtı Sil"
          tone="danger"
          className="h-7 w-7"
          onClick={() => onDelete(commentId, reply.id)}
        />
      </div>

      {reply.replies && reply.replies.length > 0 && (
        <div className="space-y-1.5 border-l-2 border-warm-200 pl-3">
          {reply.replies.map((nestedReply) => (
            <ReplyDisplay
              key={nestedReply.id}
              reply={nestedReply}
              commentId={commentId}
              onDelete={onDelete}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default CommentsManager;
