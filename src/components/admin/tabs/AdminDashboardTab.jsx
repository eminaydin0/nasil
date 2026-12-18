import { useState, useEffect, useMemo } from 'react';
import {
  ArrowRight,
  Loader2,
  Gamepad2,
  Mail,
  MessageCircle,
  Newspaper,
  Eye,
  Star,
  Smile,
  Plus,
  FilePen,
  CheckCircle2,
  Activity,
  Trophy,
  ExternalLink,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../../../lib/supabase';
import { fetchNewsDashboardStats } from '../NewsEngagementManager';
import { pendingItems } from '../adminNav';

function timeAgo(iso) {
  if (!iso) return '';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'şimdi';
  if (diff < 3600) return `${Math.floor(diff / 60)} dk önce`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} sa önce`;
  const days = Math.floor(diff / 86400);
  if (days === 1) return 'dün';
  if (days < 7) return `${days} gün önce`;
  return new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}

const fmt = (n) => Number(n || 0).toLocaleString('tr-TR');

function Panel({ title, icon: Icon, action, children }) {
  return (
    <section className="admin-card min-w-0 rounded-2xl border border-warm-200/70 bg-white">
      <div className="flex h-12 items-center justify-between gap-3 border-b border-warm-200/70 px-4">
        <h3 className="flex items-center gap-2 text-[13px] font-bold text-charcoal-900">
          {Icon && <Icon size={16} className="text-orange-600" />}
          {title}
        </h3>
        {action}
      </div>
      <div className="p-2">{children}</div>
    </section>
  );
}

function LinkButton({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:text-orange-700"
    >
      {children} <ArrowRight size={13} />
    </button>
  );
}

/** Bekleyen iş kutusu: sayı varsa turuncu ve tıklanır, yoksa "temiz" der. */
function TodoTile({ icon: Icon, label, hint, count, loading, unknown, onClick }) {
  const busy = count > 0;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex min-w-0 items-center gap-3 rounded-2xl border p-3 text-left transition-colors hover:border-orange-300 ${
        busy ? 'border-orange-200 bg-orange-50/70' : 'border-warm-200/70 bg-white'
      }`}
    >
      <span
        className={`hidden h-9 w-9 shrink-0 place-items-center rounded-lg sm:grid ${
          busy ? 'bg-orange-500 text-white' : unknown ? 'bg-warm-100' : 'bg-emerald-50 text-emerald-600'
        }`}
      >
        {busy || unknown ? <Icon size={17} className={unknown ? 'text-warm-400' : ''} /> : <CheckCircle2 size={17} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xl font-extrabold leading-none text-charcoal-900 tabular-nums">
          {loading ? <Loader2 size={18} className="animate-spin text-warm-400" /> : unknown ? '—' : count}
        </span>
        <span className="mt-1 block text-[13px] font-semibold leading-tight text-warm-700 sm:truncate sm:text-sm">{label}</span>
        <span className="hidden truncate text-[11px] text-warm-500 sm:block">{unknown ? 'Görmek için tıkla' : busy ? hint || 'İncelemek için tıkla' : 'Bekleyen yok'}</span>
      </span>
      <ArrowRight size={16} className="hidden shrink-0 text-warm-300 transition-colors group-hover:text-orange-500 sm:block" />
    </button>
  );
}

const FEED_TYPES = {
  contact: { icon: Mail, label: 'Mesaj', tab: 'contact', tone: 'bg-sky-50 text-sky-600' },
  game: { icon: MessageCircle, label: 'Oyun yorumu', tab: 'comments', tone: 'bg-violet-50 text-violet-600' },
  news: { icon: Smile, label: 'Haber yorumu', tab: 'news-engagement', tone: 'bg-amber-50 text-amber-600' },
};

export default function AdminDashboardTab({ stats, sortedGames, pending, onTabChange, onAction }) {
  const gameNames = useMemo(() => new Map((sortedGames || []).map((g) => [g.id, g.name])), [sortedGames]);
  const [feed, setFeed] = useState(null);
  const [newsStats, setNewsStats] = useState(null);
  const [popular, setPopular] = useState('games');

  useEffect(() => {
    let alive = true;
    (async () => {
      const [news, contactRes, commentsRes] = await Promise.all([
        fetchNewsDashboardStats(),
        supabase
          .from('contact_messages')
          .select('id, name, message, is_read, created_at')
          .order('created_at', { ascending: false })
          .limit(6),
        supabase
          .from('comments')
          .select('id, author_name, content, rating, created_at, game_id')
          .order('created_at', { ascending: false })
          .limit(6),
      ]);
      if (!alive) return;
      setNewsStats(news);
      const rows = [
        ...(contactRes.data || []).map((m) => ({
          id: `c${m.id}`,
          type: 'contact',
          who: m.name,
          text: m.message,
          context: m.is_read ? null : 'Okunmadı',
          at: m.created_at,
        })),
        ...(commentsRes.data || []).map((c) => ({
          id: `g${c.id}`,
          type: 'game',
          who: c.author_name,
          text: c.content,
          gameId: c.game_id,
          rating: c.rating,
          at: c.created_at,
        })),
        ...(news?.recentComments || []).map((c) => ({
          id: `n${c.id}`,
          type: 'news',
          who: c.name,
          text: c.content,
          context: c.postTitle,
          at: c.createdAt,
        })),
      ];
      rows.sort((a, b) => new Date(b.at) - new Date(a.at));
      setFeed(rows.slice(0, 8));
    })();
    return () => {
      alive = false;
    };
  }, []);

  const todos = useMemo(() => {
    const list = pendingItems(pending).map((i) => ({ ...i, loading: false }));
    list.push({
      key: 'drafts',
      label: 'Taslak haber',
      hint: 'Yayınlanmayı bekliyor',
      icon: FilePen,
      count: newsStats?.drafts || 0,
      loading: !newsStats,
      target: 'news',
    });
    return list;
  }, [pending, newsStats]);

  const topGames = useMemo(
    () => [...(sortedGames || [])].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5),
    [sortedGames]
  );

  const totalTodo = todos.reduce((s, t) => s + t.count, 0);
  const today = new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });

  const numbers = [
    { label: 'Oyun', value: fmt(stats.totalGames), icon: Gamepad2 },
    { label: 'Oyun görüntülenme', value: fmt(stats.totalViews), icon: Eye },
    { label: 'Oyun yorumu', value: fmt(stats.totalComments), icon: MessageCircle },
    { label: 'Ortalama puan', value: stats.avgRating || '—', icon: Star },
    { label: 'Haber okunma', value: newsStats ? fmt(newsStats.totalViews) : '…', icon: Newspaper },
  ];

  return (
    <div className="space-y-4">
      {/* Başlık + hızlı işlemler */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold capitalize text-warm-500">{today}</p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-charcoal-900">
            {totalTodo > 0 ? `${totalTodo} iş seni bekliyor` : 'Her şey yolunda 👌'}
          </h2>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
          <button
            type="button"
            onClick={() => onAction?.('new-game')}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-charcoal-900 h-9 px-2.5 sm:px-3 text-[13px] font-semibold text-cream-50 transition-colors hover:bg-charcoal-800"
          >
            <Plus size={15} className="hidden sm:block" /> Oyun ekle
          </button>
          <button
            type="button"
            onClick={() => onAction?.('new-news')}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-warm-200 bg-white h-9 px-2.5 sm:px-3 text-[13px] font-semibold text-warm-800 transition-colors hover:bg-cream-50"
          >
            <Plus size={15} className="hidden sm:block" /> Haber yaz
          </button>
          <button
            type="button"
            onClick={() => onAction?.('add-words')}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-warm-200 bg-white h-9 px-2.5 sm:px-3 text-[13px] font-semibold text-warm-800 transition-colors hover:bg-cream-50"
          >
            <Plus size={15} className="hidden sm:block" /> Kelime ekle
          </button>
        </div>
      </div>

      {/* Bekleyen işler */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {todos.map((t) => (
          <TodoTile
            key={t.key}
            icon={t.icon}
            label={t.label}
            hint={t.hint}
            count={t.count}
            loading={t.loading}
            unknown={t.unknown}
            onClick={() => onTabChange?.(t.target)}
          />
        ))}
      </div>

      {/* Rakamlar */}
      <div className="admin-card grid grid-cols-2 overflow-hidden rounded-2xl border border-warm-200/70 bg-white sm:grid-cols-5 sm:divide-x sm:divide-warm-200/70">
        {numbers.map((n) => (
          <div key={n.label} className="flex items-center gap-3 px-4 py-3">
            <n.icon size={18} className="shrink-0 text-warm-400" />
            <div className="min-w-0">
              <div className="text-lg font-extrabold text-charcoal-900 tabular-nums">{n.value}</div>
              <div className="truncate text-[11px] font-semibold text-warm-500">{n.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Son hareketler */}
        <Panel title="Son hareketler" icon={Activity} action={<LinkButton onClick={() => onTabChange?.('contact')}>Mesajlar</LinkButton>}>
          {!feed ? (
            <div className="flex justify-center py-12">
              <Loader2 size={22} className="animate-spin text-orange-500" />
            </div>
          ) : feed.length === 0 ? (
            <p className="py-12 text-center text-sm text-warm-500">Henüz hareket yok</p>
          ) : (
            <ul>
              {feed.map((row) => {
                const t = FEED_TYPES[row.type];
                const context =
                  row.type === 'game'
                    ? [gameNames.get(row.gameId), row.rating ? `${row.rating}★` : null].filter(Boolean).join(' · ')
                    : row.context;
                return (
                  <li key={row.id}>
                    <button
                      type="button"
                      onClick={() => onTabChange?.(t.tab)}
                      className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-cream-50"
                    >
                      <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${t.tone}`} title={t.label}>
                        <t.icon size={15} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm font-bold text-charcoal-900">{row.who || 'Anonim'}</span>
                          <span className="shrink-0 text-[11px] text-warm-400">{timeAgo(row.at)}</span>
                        </span>
                        <span className="block truncate text-xs text-warm-600">{row.text}</span>
                        {context && (
                          <span
                            className={`mt-0.5 block truncate text-[11px] font-semibold ${
                              context === 'Okunmadı' ? 'text-orange-600' : 'text-warm-400'
                            }`}
                          >
                            {context}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        {/* En popüler */}
        <Panel
          title="En çok görüntülenen"
          icon={Trophy}
          action={
            <div className="flex rounded-lg bg-warm-100 p-0.5 text-xs font-semibold" role="tablist">
              {[
                ['games', 'Oyunlar'],
                ['news', 'Haberler'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={popular === id}
                  onClick={() => setPopular(id)}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    popular === id ? 'bg-white text-charcoal-900 shadow-sm' : 'text-warm-500 hover:text-charcoal-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          }
        >
          {popular === 'games' ? (
            topGames.length === 0 ? (
              <p className="py-12 text-center text-sm text-warm-500">Henüz oyun yok</p>
            ) : (
              <ol>
                {topGames.map((g, i) => (
                  <li key={g.id} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-cream-50">
                    <span className="w-4 text-center text-xs font-black text-warm-400">{i + 1}</span>
                    <img src={g.image} alt="" width="40" height="40" loading="lazy" className="h-10 w-10 shrink-0 rounded-lg bg-warm-100 object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-charcoal-900">{g.name}</span>
                      <span className="block truncate text-[11px] text-warm-500">{g.category}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-warm-600 tabular-nums">
                      <Eye size={13} /> {fmt(g.views)}
                    </span>
                  </li>
                ))}
              </ol>
            )
          ) : !newsStats ? (
            <div className="flex justify-center py-12">
              <Loader2 size={22} className="animate-spin text-orange-500" />
            </div>
          ) : newsStats.topPosts.length === 0 ? (
            <p className="py-12 text-center text-sm text-warm-500">Henüz yayınlanmış haber yok</p>
          ) : (
            <ol>
              {newsStats.topPosts.map((p, i) => (
                <li key={p.id} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-cream-50">
                  <span className="w-4 text-center text-xs font-black text-warm-400">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-bold text-charcoal-900">{p.title}</span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-warm-600 tabular-nums">
                    <Eye size={13} /> {fmt(p.view_count)}
                  </span>
                  <Link
                    to={`/haberler/${p.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Haberi aç"
                    className="text-warm-400 hover:text-orange-600"
                  >
                    <ExternalLink size={14} />
                  </Link>
                </li>
              ))}
            </ol>
          )}
          <div className="px-3 pb-2 pt-1">
            <LinkButton onClick={() => onTabChange?.('analytics')}>Tüm analitik</LinkButton>
          </div>
        </Panel>
      </div>
    </div>
  );
}
