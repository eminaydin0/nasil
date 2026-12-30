import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import AdminLogin from '../../components/admin/AdminLogin';
import AdminSidebar from '../../components/admin/AdminSidebar';
import { ADMIN_NAV_ITEMS } from '../../components/admin/adminNav';
import AdminTopbar from '../../components/admin/AdminTopbar';
import AdminCommandPalette from '../../components/admin/AdminCommandPalette';
import GamesTable from '../../components/admin/GamesTable';
import GameModal from '../../components/admin/GameModal';
import CommentsManager from '../../components/admin/CommentsManager';
import CarouselManager from '../../components/admin/CarouselManager';
import GameOfTheDayManager from '../../components/admin/GameOfTheDayManager';
import ContentManager from '../../components/admin/ContentManager';
import ContactManager from '../../components/admin/ContactManager';
import UserManager from '../../components/admin/UserManager';
import CategoryManager from '../../components/admin/CategoryManager';
import NewsManager from '../../components/admin/NewsManager';
import NewsEngagementManager, {
  fetchRecentNewsCommentCount,
  markNewsCommentsSeen,
} from '../../components/admin/NewsEngagementManager';
import FreeGamesManager from '../../components/admin/FreeGamesManager';
import DealsManager from '../../components/admin/DealsManager';
import WordManager from '../../components/admin/WordManager';
import { adminLogout, hasValidAdminSession } from '../../utils/adminAuth';
import { clearWordAdminToken, hasWordAdminToken, wordAdmin } from '../../lib/wordAdmin';
import AdminDashboardTab from '../../components/admin/tabs/AdminDashboardTab';
import AdminAnalyticsTab from '../../components/admin/tabs/AdminAnalyticsTab';
import { supabase } from '../../lib/supabase';
import { notifyIndexNow } from '../../lib/indexNow';
import { useCategories } from '../../hooks/useCategories';
import { useConfirm } from '../../components/ui';

const VALID_ADMIN_TABS = new Set(ADMIN_NAV_ITEMS.map((item) => item.id));

const trackAdminAction = (action, details) => {
  if (import.meta.env.DEV) {
    console.log(`[Admin Action] ${action}:`, details);
  }
};

function AdminPanel() {
  const navigate = useNavigate();
  const { tab: tabParam } = useParams();
  const { categories: adminCategories } = useCategories();
  const confirm = useConfirm();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [games, setGames] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingGame, setEditingGame] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeTab = useMemo(() => {
    if (tabParam && VALID_ADMIN_TABS.has(tabParam)) return tabParam;
    return 'dashboard';
  }, [tabParam]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('adminSidebarCollapsed') === '1';
    } catch {
      return false;
    }
  });
  const [sortBy, setSortBy] = useState('id');
  const [sortDirection, setSortDirection] = useState('asc');
  const [selectedGames, setSelectedGames] = useState([]);
  const [stats, setStats] = useState({
    totalGames: 0,
    totalViews: 0,
    totalComments: 0,
    avgRating: 0,
  });
  const [sortedGames, setSortedGames] = useState([]);
  const [unreadContactCount, setUnreadContactCount] = useState(0);
  const [recentNewsCommentsCount, setRecentNewsCommentsCount] = useState(0);
  const [pendingWordsCount, setPendingWordsCount] = useState(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const wordsFetchedAt = useRef(0);

  useEffect(() => {
    const adminData = localStorage.getItem('adminData') || sessionStorage.getItem('adminData');
    if (!adminData) return;
    // Anahtarı olmayan ya da süresi dolan oturum giriş ekranına döner; yoksa analitik boş görünürdü
    hasValidAdminSession(supabase).then((valid) => {
      if (!valid) return;
      setIsAuthenticated(true);
      loadGames();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!tabParam || !VALID_ADMIN_TABS.has(tabParam)) {
      navigate('/admin-panel/dashboard', { replace: true });
    }
  }, [tabParam, navigate]);

  // Onay bekleyen kelimeler Edge Function'dan gelir; her 20 sn'de değil, en fazla dakikada bir sorulur.
  const loadPendingWords = useCallback(async (force = false) => {
    if (!hasWordAdminToken()) {
      setPendingWordsCount(null);
      return;
    }
    if (!force && Date.now() - wordsFetchedAt.current < 60_000) return;
    wordsFetchedAt.current = Date.now();
    try {
      const s = await wordAdmin('stats');
      setPendingWordsCount(s?.suggestions?.pending || 0);
    } catch {
      /* fonksiyon yoksa ya da token düştüyse rozet gösterme */
      setPendingWordsCount(null);
    }
  }, []);

  // Unread contact + unseen news comments for badges
  const loadBadges = useCallback(async () => {
    loadPendingWords();
    try {
      const [contactRes, newsComments] = await Promise.all([
        supabase
          .from('contact_messages')
          .select('id', { count: 'exact', head: true })
          .eq('is_read', false),
        fetchRecentNewsCommentCount(7),
      ]);
      setUnreadContactCount(contactRes.count || 0);
      setRecentNewsCommentsCount(newsComments);
    } catch (err) {
      console.error('Badge count error:', err);
    }
  }, [loadPendingWords]);

  useEffect(() => {
    if (!isAuthenticated) return;

    loadBadges();
    const interval = setInterval(loadBadges, 20000);

    const channel = supabase
      .channel('admin-badges')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'contact_messages' },
        () => loadBadges()
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'news_comments' },
        () => loadBadges()
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [isAuthenticated, loadBadges]);

  const handleNewsEngagementSeen = useCallback(() => {
    markNewsCommentsSeen();
    setRecentNewsCommentsCount(0);
  }, []);

  const handleContactUnreadChange = useCallback((count) => {
    setUnreadContactCount(count);
  }, []);

  // target: 'news' ya da 'words?gorunum=pending' gibi sorgulu bir sekme
  const handleTabChange = useCallback(
    (target) => {
      const [tabId, search] = String(target).split('?');
      const next = VALID_ADMIN_TABS.has(tabId) ? tabId : 'dashboard';
      navigate(`/admin-panel/${next}${search ? `?${search}` : ''}`);
      if (tabId === 'news-engagement' || tabId === 'contact') {
        setTimeout(() => loadBadges(), 400);
      } else {
        loadBadges();
      }
    },
    [loadBadges, navigate]
  );

  // Kelime sayfasında onay/ret yapıldıysa oradan çıkınca rozet hemen güncellensin
  const prevTab = useRef(activeTab);
  useEffect(() => {
    if (prevTab.current === 'words' && activeTab !== 'words') loadPendingWords(true);
    prevTab.current = activeTab;
  }, [activeTab, loadPendingWords]);

  const handleQuickAction = useCallback(
    (actionId) => {
      if (actionId === 'new-game') {
        handleTabChange('games');
        setEditingGame(null);
        setShowAddModal(true);
      } else if (actionId === 'new-news') handleTabChange('news?yeni=1');
      else if (actionId === 'add-words') handleTabChange('words?yeni=1');
      else if (actionId === 'pending-words') handleTabChange('words?gorunum=pending');
      else if (actionId === 'open-site') window.open('/', '_blank', 'noopener');
    },
    [handleTabChange]
  );

  // Admin modu: kök yazı boyutu ve sade buton/form stilleri (index.css html.admin-root)
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('admin-root');
    return () => root.classList.remove('admin-root');
  }, []);

  // Ctrl+K / ⌘K: hızlı arama
  useEffect(() => {
    if (!isAuthenticated) return;
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isAuthenticated]);

  const pending = useMemo(
    () => ({
      contact: unreadContactCount,
      newsComments: recentNewsCommentsCount,
      words: pendingWordsCount,
    }),
    [unreadContactCount, recentNewsCommentsCount, pendingWordsCount]
  );

  // Açık sekmedeyken yeni öğe gelirse o sekmenin badge'ini şişirme
  useEffect(() => {
    if (!isAuthenticated) return;
    if (activeTab === 'news-engagement' && recentNewsCommentsCount > 0) {
      markNewsCommentsSeen();
      setRecentNewsCommentsCount(0);
    }
  }, [isAuthenticated, activeTab, recentNewsCommentsCount]);

  const loadGames = async () => {
    try {
      const { data, error } = await supabase
        .from('games')
        .select('*, gallery:game_gallery_images(image_url)')
        .order('id', { ascending: true });

      if (error) throw error;

      const formattedGames = data.map((g) => ({
        id: g.id,
        slug: g.slug,
        name: g.name,
        category: g.category,
        players: g.players,
        difficulty: g.difficulty,
        image: g.image,
        gallery: g.gallery ? g.gallery.map((item) => item.image_url) : [],
        shortDescription: g.short_description,
        description: g.description,
        rules: g.rules,
        tips: g.tips,
        videoUrl: g.video_url || '',
        videoTitle: g.video_title || '',
        playTimeMinutes: g.play_time_minutes || '',
        faq: Array.isArray(g.faq) ? g.faq : [],
        digitalInfo: g.digital_info || null,
      }));

      setGames(formattedGames);

      await calculateStats(formattedGames);

      const gamesWithStats = await loadGamesWithStats(formattedGames);
      setSortedGames(gamesWithStats);
    } catch (error) {
      console.error('Error loading games from Supabase:', error);
      setGames([]);
    }
  };

  const calculateStats = async (gamesList) => {
    try {
      const [viewsRes, commentsRes] = await Promise.all([
        supabase.from('game_views').select('view_count'),
        supabase.from('comments').select('rating'),
      ]);

      const totalViews =
        viewsRes.data?.reduce((sum, v) => sum + (v.view_count || 0), 0) || 0;
      const totalComments = commentsRes.data?.length || 0;
      const avgRating =
        totalComments > 0
          ? commentsRes.data.reduce((sum, c) => sum + c.rating, 0) / totalComments
          : 0;

      setStats({
        totalGames: gamesList.length,
        totalViews,
        totalComments,
        avgRating: avgRating.toFixed(1),
      });
    } catch (error) {
      console.error('Error calculating stats:', error);
      setStats({
        totalGames: gamesList.length,
        totalViews: 0,
        totalComments: 0,
        avgRating: 0,
      });
    }
  };

  // Tek sorguda tum oyunlarin view ve yorum istatistiklerini cek (N+1 fix)
  const loadGamesWithStats = async (gamesList) => {
    try {
      const ids = gamesList.map((g) => g.id);
      if (ids.length === 0) return gamesList;

      const [viewsRes, commentsRes] = await Promise.all([
        supabase.from('game_views').select('game_id, view_count').in('game_id', ids),
        supabase.from('comments').select('game_id, rating').in('game_id', ids),
      ]);

      const viewMap = new Map();
      (viewsRes.data || []).forEach((v) => {
        viewMap.set(v.game_id, v.view_count || 0);
      });

      const commentMap = new Map();
      (commentsRes.data || []).forEach((c) => {
        const arr = commentMap.get(c.game_id) || [];
        arr.push(c.rating);
        commentMap.set(c.game_id, arr);
      });

      return gamesList.map((g) => {
        const ratings = commentMap.get(g.id) || [];
        const rating =
          ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
        return {
          ...g,
          views: viewMap.get(g.id) || 0,
          commentCount: ratings.length,
          rating,
        };
      });
    } catch (error) {
      console.error('Error loading game stats:', error);
      return gamesList.map((g) => ({ ...g, views: 0, commentCount: 0, rating: 0 }));
    }
  };

  const handleLogin = () => {
    setIsAuthenticated(true);
    loadGames();
    trackAdminAction('login', 'Admin panel login successful');
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    localStorage.removeItem('adminData');
    sessionStorage.removeItem('adminData');
    clearWordAdminToken();
    adminLogout(supabase).catch(() => {});
    trackAdminAction('logout', 'Admin panel logout');
    toast.success('Başarıyla çıkış yaptınız!');
  };

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('adminSidebarCollapsed', next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const handleDeleteGame = async (id) => {
    const game = games.find((g) => g.id === id);
    const ok = await confirm({
      type: 'danger',
      title: 'Oyunu sil',
      description: game
        ? `"${game.name}" oyununu kalıcı olarak silmek üzeresiniz. Bu işlem geri alınamaz.`
        : 'Bu oyunu silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.',
      confirmText: 'Evet, Sil',
      cancelText: 'Vazgeç',
    });
    if (!ok) return;
    try {
      const { error } = await supabase.from('games').delete().eq('id', id);
      if (error) throw error;
      const updatedGames = games.filter((g) => g.id !== id);
      setGames(updatedGames);
      trackAdminAction('delete_game', `Game ID: ${id}`);
      toast.success('Oyun başarıyla silindi!');
    } catch (error) {
      console.error('Error deleting game:', error);
      toast.error('Oyun silinirken hata oluştu!');
    }
  };

  const handleSaveGame = async (gameData) => {
    try {
      let gameId;
      const seoFields = {
        video_url: gameData.videoUrl ?? null,
        video_title: gameData.videoTitle ?? null,
        play_time_minutes: gameData.playTimeMinutes ?? null,
        faq: Array.isArray(gameData.faq) ? gameData.faq : [],
        digital_info: gameData.digitalInfo ?? null,
      };

      if (editingGame) {
        const { error } = await supabase
          .from('games')
          .update({
            slug: gameData.slug,
            name: gameData.name,
            category: gameData.category,
            players: gameData.players,
            difficulty: gameData.difficulty,
            image: gameData.image,
            short_description: gameData.shortDescription,
            description: gameData.description,
            rules: gameData.rules,
            tips: gameData.tips,
            ...seoFields,
          })
          .eq('id', editingGame.id);

        if (error) throw error;
        gameId = editingGame.id;
      } else {
        const { data, error } = await supabase
          .from('games')
          .insert([
            {
              slug: gameData.slug,
              name: gameData.name,
              category: gameData.category,
              players: gameData.players,
              difficulty: gameData.difficulty,
              image: gameData.image,
              short_description: gameData.shortDescription,
              description: gameData.description,
              rules: gameData.rules,
              tips: gameData.tips,
              ...seoFields,
            },
          ])
          .select()
          .single();

        if (error) throw error;
        gameId = data.id;
      }
      notifyIndexNow('game', gameData.slug);

      if (gameData.gallery) {
        const { error: deleteError } = await supabase
          .from('game_gallery_images')
          .delete()
          .eq('game_id', gameId);

        if (deleteError) console.error('Error clearing gallery:', deleteError);

        if (gameData.gallery.length > 0) {
          const galleryInserts = gameData.gallery.map((url, index) => ({
            game_id: gameId,
            image_url: url,
            order_index: index,
          }));
          const { error: insertError } = await supabase
            .from('game_gallery_images')
            .insert(galleryInserts);
          if (insertError) console.error('Error inserting gallery:', insertError);
        }
      }

      setShowAddModal(false);
      setEditingGame(null);
      loadGames();
      trackAdminAction(editingGame ? 'update_game' : 'add_game', `Game: ${gameData.name}`);
      toast.success(editingGame ? 'Oyun başarıyla güncellendi!' : 'Oyun başarıyla eklendi!');
    } catch (error) {
      console.error('Error saving game:', error);
      toast.error('Oyun kaydedilirken hata oluştu!');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedGames.length === 0) return;
    const ok = await confirm({
      type: 'danger',
      title: `${selectedGames.length} oyunu sil`,
      description: `Seçili ${selectedGames.length} oyun kalıcı olarak silinecek. Bu işlem geri alınamaz.`,
      confirmText: 'Hepsini Sil',
      cancelText: 'Vazgeç',
      requireText: 'SIL',
    });
    if (!ok) return;
    try {
      const { error } = await supabase.from('games').delete().in('id', selectedGames);
      if (error) throw error;
      const updatedGames = games.filter((g) => !selectedGames.includes(g.id));
      setGames(updatedGames);
      const count = selectedGames.length;
      setSelectedGames([]);
      trackAdminAction('bulk_delete', `Deleted ${count} games`);
      toast.success(`${count} oyun başarıyla silindi!`);
    } catch (error) {
      console.error('Error deleting games:', error);
      toast.error('Oyunlar silinirken hata oluştu!');
    }
  };

  const handleExportData = async () => {
    try {
      const [commentsRes, viewsRes] = await Promise.all([
        supabase.from('comments').select('*'),
        supabase.from('game_views').select('*'),
      ]);

      const exportData = { games, comments: {}, views: {} };

      commentsRes.data?.forEach((comment) => {
        if (!exportData.comments[comment.game_id]) {
          exportData.comments[comment.game_id] = [];
        }
        exportData.comments[comment.game_id].push(comment);
      });

      viewsRes.data?.forEach((view) => {
        exportData.views[view.game_id] = view.view_count;
      });

      const dataStr = JSON.stringify(exportData, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `oyunlar-yedek-${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      trackAdminAction('export_data', `Games and comments export`);
      toast.success('Veriler başarıyla dışa aktarıldı!', { icon: '💾' });
    } catch (error) {
      console.error('Error exporting data:', error);
      toast.error('Veriler dışa aktarılırken hata oluştu!');
    }
  };

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortDirection('asc');
    }
  };

  useEffect(() => {
    if (games.length > 0) {
      loadSortedGames();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [games, sortBy, sortDirection]);

  const loadSortedGames = async () => {
    const gamesWithStats = await loadGamesWithStats(games);
    const sorted = gamesWithStats.sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'id') comparison = a.id - b.id;
      else if (sortBy === 'name') comparison = a.name.localeCompare(b.name, 'tr');
      else if (sortBy === 'category') comparison = a.category.localeCompare(b.category, 'tr');
      else if (sortBy === 'views') comparison = a.views - b.views;
      else if (sortBy === 'rating') comparison = a.rating - b.rating;
      else if (sortBy === 'comments') comparison = a.commentCount - b.commentCount;
      return sortDirection === 'asc' ? comparison : -comparison;
    });
    setSortedGames(sorted);
  };

  if (!isAuthenticated) {
    return <AdminLogin onLogin={handleLogin} />;
  }

  return (
    <div className="admin-shell min-h-screen font-sans text-charcoal-900">
      <div className="flex min-h-screen">
        <AdminSidebar
          activeTab={activeTab}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onLogout={handleLogout}
          onSearch={() => setPaletteOpen(true)}
          gameCount={games.length}
          collapsed={sidebarCollapsed}
          onToggleCollapse={toggleSidebarCollapse}
          badges={{
            contact: unreadContactCount,
            'news-engagement': recentNewsCommentsCount,
            words: pendingWordsCount,
          }}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <AdminTopbar
            activeTab={activeTab}
            onMenuClick={() => setSidebarOpen(true)}
            onSearch={() => setPaletteOpen(true)}
            onAction={handleQuickAction}
            onGo={handleTabChange}
            pending={pending}
          />

          <main key={activeTab} className="flex-1 px-3 py-4 sm:px-4 md:px-6 md:py-5">
            <div className="mx-auto max-w-[1400px]">
              {activeTab === 'dashboard' && (
                <AdminDashboardTab
                  stats={stats}
                  sortedGames={sortedGames}
                  pending={pending}
                  onTabChange={handleTabChange}
                  onAction={handleQuickAction}
                />
              )}

              {activeTab === 'games' && (
                <GamesTable
                  games={games}
                  sortedGames={sortedGames}
                  selectedGames={selectedGames}
                  setSelectedGames={setSelectedGames}
                  sortBy={sortBy}
                  sortDirection={sortDirection}
                  onSort={handleSort}
                  onEdit={(game) => {
                    setEditingGame(game);
                    setShowAddModal(true);
                  }}
                  onDelete={handleDeleteGame}
                  onBulkDelete={handleBulkDelete}
                  onExport={handleExportData}
                  onAddNew={() => {
                    setEditingGame(null);
                    setShowAddModal(true);
                  }}
                />
              )}

              {activeTab === 'comments' && <CommentsManager games={games} />}

              {activeTab === 'analytics' && (
                <AdminAnalyticsTab games={games} />
              )}

              {activeTab === 'carousel' && <CarouselManager games={games} />}
              {activeTab === 'gameoftheday' && <GameOfTheDayManager />}
              {activeTab === 'categories' && <CategoryManager />}
              {activeTab === 'news' && <NewsManager />}
              {activeTab === 'news-engagement' && (
                <NewsEngagementManager onSeen={handleNewsEngagementSeen} />
              )}
              {activeTab === 'free-games' && <FreeGamesManager />}
              {activeTab === 'deals' && <DealsManager />}
              {activeTab === 'words' && <WordManager />}
              {activeTab === 'content' && <ContentManager />}
              {activeTab === 'contact' && (
                <ContactManager onUnreadChange={handleContactUnreadChange} />
              )}
              {activeTab === 'users' && <UserManager />}
            </div>
          </main>
        </div>
      </div>

      <AdminCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onGo={handleTabChange}
        onAction={handleQuickAction}
        badges={{ contact: unreadContactCount, 'news-engagement': recentNewsCommentsCount, words: pendingWordsCount }}
      />

      {showAddModal && (
        <GameModal
          game={editingGame}
          categories={adminCategories}
          onSave={handleSaveGame}
          onClose={() => {
            setShowAddModal(false);
            setEditingGame(null);
          }}
        />
      )}
    </div>
  );
}

export default AdminPanel;
