import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ThumbsUp, ChevronDown, ChevronUp, Shuffle, Star, MessageCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../../lib/supabase';
import { trackCommentSubmit } from '../../utils/analytics';
import { useAuth } from '../../context/AuthContext';
import { HOUSE_RULE_EVENT } from '../../lib/ruleVotes';

// "kind" sütunu yoksa (SQL çalıştırılmadıysa) ev kuralı modu gizlenir.
let houseRuleSupport = null;
const checkHouseRuleSupport = () => {
  if (!houseRuleSupport) {
    houseRuleSupport = supabase
      .from('comments')
      .select('kind, rule_index')
      .limit(1)
      .then(({ error }) => !error, () => false);
  }
  return houseRuleSupport;
};

const COMMENT_MIN_LENGTH = 10;
const COMMENT_MAX_LENGTH = 1000;
const INITIAL_COMMENTS_SHOW = 15;
const INITIAL_REPLIES_SHOW = 3;
const RATING_LABELS = ['', 'Kötü', 'Fena değil', 'İyi', 'Çok iyi', 'Harika!'];
const SORT_OPTIONS = [
  { value: 'popular', label: 'En popüler' },
  { value: 'newest', label: 'En yeni' },
  { value: 'oldest', label: 'En eski' },
  { value: 'highest', label: 'En yüksek puan' },
  { value: 'lowest', label: 'En düşük puan' },
];

const shortRule = (text, max = 60) => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
};

const AVATAR_COLORS = [
  '#ef4444', '#f97316', '#d97706', '#65a30d', '#16a34a', '#059669', '#0d9488',
  '#0891b2', '#0284c7', '#2563eb', '#4f46e5', '#7c3aed', '#9333ea', '#c026d3', '#db2777', '#e11d48',
];

const avatarColor = (name) => {
  let hash = 0;
  for (const ch of String(name || '')) hash = ch.charCodeAt(0) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

const initials = (name) =>
  String(name || 'M')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toLocaleUpperCase('tr-TR') || 'M';

/** Misafir adı ziyaretler arasında aynı kalır (eskiden her oturumda değişiyordu). */
const getOrCreateGuestName = () => {
  if (typeof window === 'undefined') return 'Misafir';
  try {
    let name = localStorage.getItem('guest_display_name') || sessionStorage.getItem('guest_display_name');
    if (!name) name = `Misafir ${Math.floor(1000 + Math.random() * 9000)}`;
    localStorage.setItem('guest_display_name', name);
    return name;
  } catch {
    return 'Misafir';
  }
};

const toDate = (value) => {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatRelativeTime = (date) => {
  if (!date) return '';
  const sec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (sec < 60) return 'Az önce';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} dakika önce`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour} saat önce`;
  const day = Math.floor(hour / 24);
  if (day < 7) return `${day} gün önce`;
  if (day < 35) return `${Math.floor(day / 7)} hafta önce`;
  if (day < 365) return `${Math.floor(day / 30)} ay önce`;
  return `${Math.floor(day / 365)} yıl önce`;
};

const newReplyId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * Yanıtlar veritabanında iç içe tutulabiliyor (eski kayıtlar). Ekranda tek seviye gösterilir:
 * bir yanıta verilen yanıt "@isim" ile işaretlenir. Üst yoruma verilen yanıtta isim tekrar edilmez.
 */
function flattenReplies(replies, topAuthor) {
  const out = [];
  const walk = (list, parentName) => {
    (list || []).forEach((reply) => {
      if (!reply) return;
      let mention = reply.mentionName || parentName || null;
      if (mention && parentName === null && mention === topAuthor) mention = null;
      out.push({ ...reply, dateObj: toDate(reply.dateObj || reply.date), mention });
      if (reply.replies?.length) walk(reply.replies, reply.name);
    });
  };
  walk(replies, null);
  return out.sort((a, b) => (a.dateObj?.getTime() || 0) - (b.dateObj?.getTime() || 0));
}

function formatComment(row) {
  return {
    id: row.id,
    name: row.author_name,
    avatar: row.avatar_url,
    rating: row.rating || 0,
    comment: row.content,
    authorUserId: row.author_user_id || null,
    dateObj: toDate(row.created_at),
    likes: row.likes || 0,
    replies: Array.isArray(row.replies) ? row.replies : [],
    isTestimonial: row.is_testimonial || false,
    kind: row.kind || 'yorum',
    ruleIndex: Number.isInteger(row.rule_index) ? row.rule_index : null,
  };
}

function Avatar({ name, avatarUrl, size = 36 }) {
  return (
    <span
      className="cmt-avatar"
      style={{ width: size, height: size, fontSize: size * 0.38, background: avatarUrl ? undefined : avatarColor(name) }}
      aria-hidden="true"
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

function Stars({ value, size = 13 }) {
  return (
    <span className="cmt-stars" role="img" aria-label={`5 üzerinden ${value} puan`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={n <= value ? 'cmt-star cmt-star--on' : 'cmt-star'} aria-hidden="true" />
      ))}
    </span>
  );
}

function StarInput({ value, onChange }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="cmt-rate">
      <div className="cmt-rate__stars" role="radiogroup" aria-label="Puanın" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} yıldız — ${RATING_LABELS[n]}`}
            className={`cmt-rate__btn${n <= shown ? ' is-on' : ''}`}
            onMouseEnter={() => setHover(n)}
            onFocus={() => setHover(n)}
            onBlur={() => setHover(0)}
            onClick={() => onChange(value === n ? 0 : n)}
          >
            <Star size={22} aria-hidden="true" />
          </button>
        ))}
      </div>
      <span className="cmt-rate__label">{shown ? RATING_LABELS[shown] : 'Puan ver'}</span>
    </div>
  );
}

function TimeAgo({ date }) {
  if (!date) return null;
  return (
    <time
      className="cmt-time"
      dateTime={date.toISOString()}
      title={date.toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' })}
    >
      {formatRelativeTime(date)}
    </time>
  );
}

/** Otomatik büyüyen textarea; Esc iptal, Ctrl/⌘+Enter gönder. */
function GrowingTextarea({ value, onChange, onSubmit, onCancel, minRows = 2, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={minRows}
      value={value}
      maxLength={COMMENT_MAX_LENGTH}
      onChange={(e) => onChange(e.target.value.slice(0, COMMENT_MAX_LENGTH))}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && onCancel) {
          e.preventDefault();
          onCancel();
        } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && onSubmit) {
          e.preventDefault();
          onSubmit();
        }
      }}
      className="cmt-textarea"
      {...rest}
    />
  );
}

function CommentSection({ gameId, gameName, gameSlug, rules = [] }) {
  const { user } = useAuth();
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState('popular');
  const [likedComments, setLikedComments] = useState(() => new Set());
  const [pendingLikes, setPendingLikes] = useState(() => new Set());
  const [visibleCount, setVisibleCount] = useState(INITIAL_COMMENTS_SHOW);
  const [submitting, setSubmitting] = useState(false);
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [replyTarget, setReplyTarget] = useState(null); // { commentId, replyId, mention }
  const [replyText, setReplyText] = useState('');
  const [expandedThreads, setExpandedThreads] = useState(() => new Set());
  const [justAdded, setJustAdded] = useState(null);

  const [guestName] = useState(getOrCreateGuestName);
  const currentUserName = user?.user_metadata?.full_name || guestName;
  const currentUserAvatar = user?.user_metadata?.avatar_url || null;

  const [draft, setDraft] = useState({ rating: 0, comment: '' });
  const [composerOpen, setComposerOpen] = useState(false);
  const [houseRulesOn, setHouseRulesOn] = useState(false);
  const [composerKind, setComposerKind] = useState('yorum');
  const [composerRule, setComposerRule] = useState('');
  const [kindFilter, setKindFilter] = useState('all');
  const composerRef = useRef(null);

  const isHouseRule = houseRulesOn && composerKind === 'ev-kurali';

  const loadComments = useCallback(async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase.from('comments').select('*').eq('game_id', gameId);
      if (error) throw error;
      setComments((data || []).map(formatComment));
    } catch (error) {
      console.error('Error loading comments:', error);
      toast.error('Yorumlar yüklenirken bir sorun oluştu.');
      setComments([]);
    } finally {
      setLoading(false);
    }
  }, [gameId]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  useEffect(() => {
    let cancelled = false;
    checkHouseRuleSupport().then((ok) => {
      if (!cancelled) setHouseRulesOn(ok);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const resetComposer = useCallback(() => {
    setComposerOpen(false);
    setDraft({ rating: 0, comment: '' });
    setComposerKind('yorum');
    setComposerRule('');
  }, []);

  useEffect(() => {
    if (!houseRulesOn) return undefined;
    const onHouseRule = (event) => {
      const idx = event.detail?.ruleIndex;
      setComposerKind('ev-kurali');
      setComposerRule(Number.isInteger(idx) ? String(idx) : '');
      setComposerOpen(true);
      setTimeout(() => composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    };
    window.addEventListener(HOUSE_RULE_EVENT, onHouseRule);
    return () => window.removeEventListener(HOUSE_RULE_EVENT, onHouseRule);
  }, [houseRulesOn]);

  useEffect(() => {
    setVisibleCount(INITIAL_COMMENTS_SHOW);
    setReplyTarget(null);
    setReplyText('');
    setExpandedThreads(new Set());
    setKindFilter('all');
    resetComposer();
  }, [gameId, resetComposer]);

  useEffect(() => {
    let stored = [];
    try {
      stored = JSON.parse(localStorage.getItem('liked_comments') || '[]');
    } catch {
      stored = [];
    }
    const likes = new Set(stored);
    setLikedComments(likes);
    if (!user) return;
    supabase
      .from('comment_likes')
      .select('comment_id')
      .eq('user_id', user.id)
      .then(({ data, error }) => {
        if (error || !data) return;
        const merged = new Set([...likes, ...data.map((row) => row.comment_id)]);
        setLikedComments(merged);
        localStorage.setItem('liked_comments', JSON.stringify([...merged]));
      });
  }, [user]);

  useEffect(() => {
    if (!justAdded) return undefined;
    const timer = setTimeout(() => {
      document.getElementById(justAdded)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    const clear = setTimeout(() => setJustAdded(null), 2400);
    return () => {
      clearTimeout(timer);
      clearTimeout(clear);
    };
  }, [justAdded]);

  const houseRuleCount = useMemo(() => comments.filter((c) => c.kind === 'ev-kurali').length, [comments]);

  const ratingSummary = useMemo(() => {
    const rated = comments.filter((c) => c.rating > 0);
    if (!rated.length) return null;
    return { count: rated.length, average: rated.reduce((sum, c) => sum + c.rating, 0) / rated.length };
  }, [comments]);

  const sortedComments = useMemo(() => {
    const list = kindFilter === 'ev-kurali' ? comments.filter((c) => c.kind === 'ev-kurali') : [...comments];
    const newest = (a, b) => (b.dateObj?.getTime() || 0) - (a.dateObj?.getTime() || 0);
    const byKey = {
      newest,
      oldest: (a, b) => -newest(a, b),
      highest: (a, b) => b.rating - a.rating || newest(a, b),
      lowest: (a, b) => (a.rating || 6) - (b.rating || 6) || newest(a, b),
      popular: (a, b) => b.likes - a.likes || b.replies.length - a.replies.length || newest(a, b),
    };
    return list.sort(byKey[sortBy] || byKey.popular);
  }, [comments, sortBy, kindFilter]);

  const visibleComments = sortedComments.slice(0, visibleCount);
  const hasMoreComments = sortedComments.length > visibleCount;

  const isMine = useCallback(
    (authorUserId, name) => (user?.id ? authorUserId === user.id : name === guestName),
    [user, guestName]
  );

  const notify = async (userId, payload) => {
    if (!user?.id || !userId || userId === user.id) return;
    await supabase.from('notifications').insert({
      user_id: userId,
      link: gameSlug ? `/oyun/${gameSlug}#yorumlar` : '#yorumlar',
      ...payload,
    });
  };

  // ── Yorum gönder ──
  const trimmed = draft.comment.trim();
  const needsRating = !isHouseRule && draft.rating === 0;
  const tooShort = trimmed.length < COMMENT_MIN_LENGTH;
  const canSubmit = !submitting && !needsRating && !tooShort;
  const composerHint = needsRating
    ? 'Paylaşmak için yıldızlarla puan ver.'
    : tooShort
      ? `En az ${COMMENT_MIN_LENGTH} karakter (${trimmed.length}/${COMMENT_MIN_LENGTH})`
      : `${draft.comment.length}/${COMMENT_MAX_LENGTH}`;

  const handleSubmit = async (event) => {
    event?.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const { data, error } = await supabase
        .from('comments')
        .insert([
          {
            game_id: gameId,
            author_name: currentUserName,
            avatar_url: currentUserAvatar,
            content: trimmed,
            rating: draft.rating > 0 ? draft.rating : null,
            likes: 0,
            replies: [],
            is_testimonial: false,
            ...(user?.id && { author_user_id: user.id }),
            ...(isHouseRule && {
              kind: 'ev-kurali',
              rule_index: composerRule === '' ? null : Number(composerRule),
            }),
          },
        ])
        .select()
        .single();
      if (error) throw error;

      const created = formatComment(data);
      setComments((prev) => [created, ...prev]);
      // Yeni yorum, seçili sıralamadan bağımsız olarak hemen görünsün
      setSortBy('newest');
      if (isHouseRule) setKindFilter('all');
      setVisibleCount((c) => Math.max(c, INITIAL_COMMENTS_SHOW));
      setJustAdded(`yorum-${created.id}`);
      trackCommentSubmit(gameName || 'Unknown', gameId, draft.rating);
      toast.success(isHouseRule ? 'Ev kuralın paylaşıldı!' : 'Yorumun paylaşıldı!');
      resetComposer();
    } catch (error) {
      console.error('Error saving comment:', error);
      toast.error('Yorum kaydedilemedi. Tekrar dene.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Yanıt gönder ──
  const openReply = (commentId, replyId = null, mention = null, replyUserId = null) => {
    const same = replyTarget && replyTarget.commentId === commentId && replyTarget.replyId === replyId;
    setReplyTarget(same ? null : { commentId, replyId, mention, replyUserId });
    setReplyText('');
  };

  const cancelReply = () => {
    setReplyTarget(null);
    setReplyText('');
  };

  const handleReplySubmit = async () => {
    const text = replyText.trim();
    if (!text || !replyTarget || replySubmitting) return;
    const { commentId, mention, replyUserId } = replyTarget;
    const reply = {
      id: newReplyId(),
      text,
      dateObj: new Date().toISOString(),
      name: currentUserName,
      avatar: currentUserAvatar,
      mentionName: mention || null,
      userId: user?.id || null,
      likes: 0,
    };

    const before = comments;
    setReplySubmitting(true);
    // İyimser güncelleme: yanıt hemen görünür, zincir açılır.
    setComments((prev) => prev.map((c) => (c.id === commentId ? { ...c, replies: [...c.replies, reply] } : c)));
    setExpandedThreads((prev) => new Set(prev).add(commentId));
    setJustAdded(`yanit-${reply.id}`);
    setReplyTarget(null);
    setReplyText('');

    try {
      // Sayfadaki kopyayı değil veritabanındaki güncel listeyi temel al: aynı anda yazılan
      // ya da sayfa açıkken gelen yanıtlar ezilmesin.
      const { data: fresh, error: readError } = await supabase
        .from('comments')
        .select('replies')
        .eq('id', commentId)
        .single();
      if (readError) throw readError;
      const replies = [...(Array.isArray(fresh?.replies) ? fresh.replies : []), reply];
      const { error } = await supabase.from('comments').update({ replies }).eq('id', commentId);
      if (error) throw error;
      setComments((prev) => prev.map((c) => (c.id === commentId ? { ...c, replies } : c)));

      const parent = before.find((c) => c.id === commentId);
      const snippet = `${text.slice(0, 60)}${text.length > 60 ? '…' : ''}`;
      await notify(parent?.authorUserId, {
        type: 'comment_reply',
        title: 'Yorumuna yanıt verildi',
        content: `${currentUserName}: ${snippet}`,
        icon: '💬',
      });
      if (replyUserId && replyUserId !== parent?.authorUserId) {
        await notify(replyUserId, {
          type: 'comment_reply',
          title: 'Yanıtına yanıt verildi',
          content: `${currentUserName}: ${snippet}`,
          icon: '💬',
        });
      }
    } catch (error) {
      console.error('Reply error:', error);
      setComments(before);
      setReplyTarget(replyTarget);
      setReplyText(text);
      toast.error('Yanıt kaydedilemedi. Tekrar dene.');
    } finally {
      setReplySubmitting(false);
    }
  };

  // ── Beğeni ──
  const handleLike = async (commentId) => {
    if (pendingLikes.has(commentId)) return;
    const wasLiked = likedComments.has(commentId);
    const delta = wasLiked ? -1 : 1;
    const nextLiked = new Set(likedComments);
    if (wasLiked) nextLiked.delete(commentId);
    else nextLiked.add(commentId);

    setPendingLikes((prev) => new Set(prev).add(commentId));
    setLikedComments(nextLiked);
    localStorage.setItem('liked_comments', JSON.stringify([...nextLiked]));
    setComments((prev) => prev.map((c) => (c.id === commentId ? { ...c, likes: Math.max(0, c.likes + delta) } : c)));

    try {
      if (user) {
        if (wasLiked) await supabase.from('comment_likes').delete().eq('user_id', user.id).eq('comment_id', commentId);
        else await supabase.from('comment_likes').insert({ user_id: user.id, comment_id: commentId });
      }
      // Sayıyı veritabanındaki güncel değer üzerinden değiştir (başkasının beğenisi ezilmesin).
      const { data } = await supabase.from('comments').select('likes').eq('id', commentId).single();
      const likes = Math.max(0, (data?.likes || 0) + delta);
      await supabase.from('comments').update({ likes }).eq('id', commentId);
      setComments((prev) => prev.map((c) => (c.id === commentId ? { ...c, likes } : c)));

      if (!wasLiked) {
        const target = comments.find((c) => c.id === commentId);
        await notify(target?.authorUserId, {
          type: 'comment_like',
          title: 'Yorumun beğenildi',
          content: `${currentUserName} yorumunu beğendi.`,
          icon: '❤️',
        });
      }
    } catch (error) {
      console.error('Like error:', error);
    } finally {
      setPendingLikes((prev) => {
        const next = new Set(prev);
        next.delete(commentId);
        return next;
      });
    }
  };

  const toggleThread = (commentId) =>
    setExpandedThreads((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) next.delete(commentId);
      else next.add(commentId);
      return next;
    });

  const replyFormProps = {
    replyText,
    setReplyText,
    onCancel: cancelReply,
    onSubmit: handleReplySubmit,
    submitting: replySubmitting,
    currentUserName,
    currentUserAvatar,
  };

  return (
    <section id="yorumlar" className="gd-card gd-section gd-comments cmt" aria-labelledby="yorumlar-baslik">
      <header className="cmt-head">
        <div className="cmt-head__title">
          <h2 id="yorumlar-baslik">
            Yorumlar
            {!loading && <span className="cmt-count">{comments.length}</span>}
          </h2>
          {ratingSummary && (
            <p className="cmt-summary">
              <Star size={14} className="cmt-star cmt-star--on" aria-hidden="true" />
              <strong>{ratingSummary.average.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}</strong>
              <span>· {ratingSummary.count} puan</span>
            </p>
          )}
        </div>

        {comments.length > 1 && (
          <div className="cmt-head__tools">
            {houseRulesOn && houseRuleCount > 0 && (
              <div className="cmt-tabs" role="group" aria-label="Yorum türü">
                {[
                  { value: 'all', label: 'Tümü' },
                  { value: 'ev-kurali', label: `Ev kuralları · ${houseRuleCount}` },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={kindFilter === opt.value}
                    className={`cmt-chip${kindFilter === opt.value ? ' is-on' : ''}`}
                    onClick={() => setKindFilter(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
            <label className="cmt-sort">
              <span className="sr-only">Sıralama</span>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
          </div>
        )}
      </header>

      <div className="cmt-body">
        {/* Yazma kutusu */}
        <div ref={composerRef} className="cmt-composer">
          <Avatar name={currentUserName} avatarUrl={currentUserAvatar} size={36} />
          {!composerOpen ? (
            <button type="button" className="cmt-composer__prompt" onClick={() => setComposerOpen(true)}>
              {gameName ? `${gameName} hakkında ne düşünüyorsun?` : 'Yorum ekle…'}
            </button>
          ) : (
            <form className="cmt-box" onSubmit={handleSubmit}>
              {houseRulesOn && (
                <div className="cmt-tabs" role="group" aria-label="Ne paylaşmak istiyorsun?">
                  {[
                    { value: 'yorum', label: 'Yorum' },
                    { value: 'ev-kurali', label: 'Bizde böyle oynanır' },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={composerKind === opt.value}
                      className={`cmt-chip${composerKind === opt.value ? ' is-on' : ''}`}
                      onClick={() => setComposerKind(opt.value)}
                    >
                      {opt.value === 'ev-kurali' && <Shuffle size={12} aria-hidden="true" />}
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {isHouseRule && rules.length > 0 && (
                <label className="cmt-rule">
                  <span>Hangi kural?</span>
                  <select value={composerRule} onChange={(e) => setComposerRule(e.target.value)}>
                    <option value="">Genel / birden fazla kural</option>
                    {rules.map((rule, idx) => (
                      <option key={idx} value={String(idx)}>
                        {idx + 1}. {shortRule(rule)}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="cmt-box__rate">
                <StarInput value={draft.rating} onChange={(rating) => setDraft((d) => ({ ...d, rating }))} />
                {isHouseRule && <span className="cmt-muted">isteğe bağlı</span>}
              </div>

              <GrowingTextarea
                autoFocus
                minRows={3}
                value={draft.comment}
                onChange={(comment) => setDraft((d) => ({ ...d, comment }))}
                onSubmit={handleSubmit}
                onCancel={resetComposer}
                aria-label="Yorumun"
                placeholder={
                  isHouseRule
                    ? `Sizde ${gameName || 'bu oyun'} nasıl oynanıyor? Örn: Bizde bu kural farklı, şöyle oynuyoruz…`
                    : 'Oyunu nasıl buldun? Kurallarda zorlandığın bir yer oldu mu?'
                }
              />

              <div className="cmt-box__foot">
                <p className={`cmt-hint${needsRating || tooShort ? '' : ' is-ok'}`} aria-live="polite">
                  {composerHint}
                </p>
                <div className="cmt-box__actions">
                  <button type="button" className="cmt-btn cmt-btn--ghost" onClick={resetComposer}>
                    İptal
                  </button>
                  <button type="submit" className="cmt-btn cmt-btn--primary" disabled={!canSubmit}>
                    {submitting ? 'Gönderiliyor…' : isHouseRule ? 'Paylaş' : 'Yorum yap'}
                  </button>
                </div>
              </div>
              {!user && (
                <p className="cmt-as">
                  <strong>{guestName}</strong> olarak paylaşacaksın ·{' '}
                  <Link to="/auth">Giriş yap</Link>, yanıtlardan haberin olsun.
                </p>
              )}
            </form>
          )}
        </div>

        {/* Liste */}
        {loading ? (
          <div className="cmt-list" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <div key={i} className="cmt-skel">
                <span className="cmt-skel__avatar" />
                <div>
                  <span className="cmt-skel__line" style={{ width: '30%' }} />
                  <span className="cmt-skel__line" />
                  <span className="cmt-skel__line" style={{ width: '70%' }} />
                </div>
              </div>
            ))}
          </div>
        ) : comments.length === 0 ? (
          <div className="cmt-empty">
            <MessageCircle size={28} aria-hidden="true" />
            <p className="cmt-empty__title">Henüz yorum yok</p>
            <p className="cmt-empty__text">Oynadıysan puan ver, ilk yorumu sen yaz.</p>
            {!composerOpen && (
              <button type="button" className="cmt-btn cmt-btn--primary" onClick={() => setComposerOpen(true)}>
                İlk yorumu yaz
              </button>
            )}
          </div>
        ) : (
          <ol className="cmt-list">
            {visibleComments.map((comment) => (
              <CommentItem
                key={comment.id}
                comment={comment}
                rules={rules}
                isLiked={likedComments.has(comment.id)}
                likePending={pendingLikes.has(comment.id)}
                onLike={() => handleLike(comment.id)}
                mine={isMine(comment.authorUserId, comment.name)}
                isMine={isMine}
                expanded={expandedThreads.has(comment.id)}
                onToggleThread={() => toggleThread(comment.id)}
                replyTarget={replyTarget}
                openReply={openReply}
                highlight={justAdded}
                replyFormProps={replyFormProps}
              />
            ))}
          </ol>
        )}

        {hasMoreComments && (
          <button
            type="button"
            className="cmt-more"
            onClick={() => setVisibleCount((c) => c + INITIAL_COMMENTS_SHOW)}
          >
            Daha fazla yorum göster ({sortedComments.length - visibleCount})
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}

function ReplyForm({ mention, replyText, setReplyText, onCancel, onSubmit, submitting, currentUserName, currentUserAvatar }) {
  return (
    <div className="cmt-reply-form">
      <Avatar name={currentUserName} avatarUrl={currentUserAvatar} size={28} />
      <div className="cmt-box cmt-box--compact">
        {mention && (
          <p className="cmt-replying">
            <span className="cmt-mention">@{mention}</span> kişisine yanıt
          </p>
        )}
        <GrowingTextarea
          autoFocus
          minRows={1}
          value={replyText}
          onChange={setReplyText}
          onSubmit={onSubmit}
          onCancel={onCancel}
          aria-label="Yanıtın"
          placeholder="Yanıtını yaz…"
        />
        <div className="cmt-box__foot">
          <p className="cmt-hint is-ok">Ctrl + Enter ile gönder</p>
          <div className="cmt-box__actions">
            <button type="button" className="cmt-btn cmt-btn--ghost" onClick={onCancel}>
              İptal
            </button>
            <button
              type="button"
              className="cmt-btn cmt-btn--primary"
              onClick={onSubmit}
              disabled={submitting || !replyText.trim()}
            >
              {submitting ? 'Gönderiliyor…' : 'Yanıtla'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CommentItem({
  comment,
  rules,
  isLiked,
  likePending,
  onLike,
  mine,
  isMine,
  expanded,
  onToggleThread,
  replyTarget,
  openReply,
  highlight,
  replyFormProps,
}) {
  const [visibleReplies, setVisibleReplies] = useState(INITIAL_REPLIES_SHOW);
  const replies = useMemo(() => flattenReplies(comment.replies, comment.name), [comment.replies, comment.name]);
  const replyCount = replies.length;
  const domId = `yorum-${comment.id}`;
  const replyingHere = replyTarget?.commentId === comment.id;
  const replyingToComment = replyingHere && replyTarget.replyId === null;
  const rule = comment.ruleIndex !== null ? rules[comment.ruleIndex] : null;

  // Yeni eklenen yanıt sayfalamanın dışında kalmasın
  const highlightIndex = replies.findIndex((r) => `yanit-${r.id}` === highlight);
  const shownReplies = Math.max(visibleReplies, highlightIndex + 1);

  return (
    <li id={domId} className={`cmt-item${highlight === domId ? ' is-new' : ''}`}>
      <Avatar name={comment.name} avatarUrl={comment.avatar} size={36} />
      <div className="cmt-item__main">
        <div className="cmt-meta">
          <span className="cmt-name">{comment.name}</span>
          {mine && <span className="cmt-badge">Sen</span>}
          {comment.isTestimonial && <span className="cmt-badge cmt-badge--accent">Onaylı</span>}
          <TimeAgo date={comment.dateObj} />
        </div>

        {(comment.rating > 0 || comment.kind === 'ev-kurali') && (
          <div className="cmt-tags">
            {comment.rating > 0 && <Stars value={comment.rating} />}
            {comment.kind === 'ev-kurali' && (
              <a
                href={rule ? `#adim-${comment.ruleIndex + 1}` : '#nasil-oynanir'}
                className="cmt-house"
                title={rule || undefined}
              >
                <Shuffle size={11} aria-hidden="true" />
                Ev kuralı{rule ? ` · ${comment.ruleIndex + 1}. adım` : ''}
              </a>
            )}
          </div>
        )}

        <p className="cmt-text">{comment.comment}</p>

        <div className="cmt-actions">
          <button
            type="button"
            className={`cmt-action${isLiked ? ' is-on' : ''}`}
            onClick={onLike}
            disabled={likePending}
            aria-pressed={isLiked}
            aria-label={isLiked ? 'Beğeniyi geri al' : 'Beğen'}
          >
            <ThumbsUp size={15} aria-hidden="true" />
            {comment.likes > 0 && <span>{comment.likes}</span>}
          </button>
          <button
            type="button"
            className={`cmt-action${replyingToComment ? ' is-on' : ''}`}
            onClick={() => openReply(comment.id)}
            aria-expanded={replyingToComment}
          >
            Yanıtla
          </button>
        </div>

        {replyingToComment && <ReplyForm mention={null} {...replyFormProps} />}

        {replyCount > 0 && (
          <button type="button" className="cmt-thread-toggle" onClick={onToggleThread} aria-expanded={expanded}>
            {expanded ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
            {expanded ? 'Yanıtları gizle' : `${replyCount} yanıt`}
          </button>
        )}

        {expanded && replyCount > 0 && (
          <ol className="cmt-replies">
            {replies.slice(0, shownReplies).map((reply) => {
              const replyDomId = `yanit-${reply.id}`;
              const replyingThis = replyingHere && replyTarget.replyId === reply.id;
              return (
                <li key={reply.id} id={replyDomId} className={`cmt-reply${highlight === replyDomId ? ' is-new' : ''}`}>
                  <Avatar name={reply.name} avatarUrl={reply.avatar} size={28} />
                  <div className="cmt-item__main">
                    <div className="cmt-meta">
                      <span className="cmt-name">{reply.name}</span>
                      {isMine(reply.userId, reply.name) && <span className="cmt-badge">Sen</span>}
                      <TimeAgo date={reply.dateObj} />
                    </div>
                    <p className="cmt-text">
                      {reply.mention && <span className="cmt-mention">@{reply.mention}</span>}
                      {reply.text}
                    </p>
                    <div className="cmt-actions">
                      <button
                        type="button"
                        className={`cmt-action${replyingThis ? ' is-on' : ''}`}
                        onClick={() => openReply(comment.id, reply.id, reply.name, reply.userId || null)}
                        aria-expanded={replyingThis}
                      >
                        Yanıtla
                      </button>
                    </div>
                    {replyingThis && <ReplyForm mention={reply.name} {...replyFormProps} />}
                  </div>
                </li>
              );
            })}
            {shownReplies < replyCount && (
              <li>
                <button
                  type="button"
                  className="cmt-thread-toggle"
                  onClick={() => setVisibleReplies(shownReplies + INITIAL_REPLIES_SHOW * 2)}
                >
                  <ChevronDown size={16} aria-hidden="true" />
                  {replyCount - shownReplies} yanıt daha
                </button>
              </li>
            )}
          </ol>
        )}
      </div>
    </li>
  );
}

export default CommentSection;
