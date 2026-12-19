import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../../lib/supabase';
import { Save, Sparkles, Calendar, Check, Loader2, Gamepad2, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../ui';
import {
  AdminToolbar,
  AdminSearchInput,
  AdminFilterSelect,
  AdminCard,
  AdminBadge,
  AdminFormSection,
  AdminField,
  adminInput,
} from './adminUi';

const norm = (s) => (s || '').toLocaleLowerCase('tr-TR');

export default function GameOfTheDayManager() {
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [selectedGameId, setSelectedGameId] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [customDescription, setCustomDescription] = useState('');
  const [currentSelection, setCurrentSelection] = useState(null);

  useEffect(() => {
    fetchGames();
    fetchCurrentSelection();
  }, []);

  const fetchGames = async () => {
    try {
      const { data, error } = await supabase
        .from('games')
        .select('id, name, category, image')
        .order('name');

      if (error) throw error;
      setGames(data);
    } catch (error) {
      console.error('Error fetching games:', error);
      toast.error('Oyunlar yüklenirken hata oluştu');
    }
  };

  const fetchCurrentSelection = async () => {
    try {
      const { data, error } = await supabase
        .from('daily_game_selection')
        .select(`
          *,
          game:games (
            id,
            name,
            image
          )
        `)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error && error.code !== 'PGRST116') throw error;

      if (data) {
        setCurrentSelection(data);
        setSelectedGameId(data.game_id);
        setCustomTitle(data.custom_title || '');
        setCustomDescription(data.custom_description || '');
      }
    } catch (error) {
      console.error('Error fetching current selection:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!selectedGameId) {
      toast.error('Lütfen bir oyun seçin');
      return;
    }

    setSaving(true);
    try {
      // Önceki seçimleri pasif yap (isteğe bağlı, ama temiz tutmak için iyi)
      await supabase
        .from('daily_game_selection')
        .update({ is_active: false })
        .eq('is_active', true);

      // Yeni seçimi ekle
      const { error } = await supabase
        .from('daily_game_selection')
        .insert({
          game_id: selectedGameId,
          custom_title: customTitle,
          custom_description: customDescription,
          is_active: true
        });

      if (error) throw error;

      toast.success('Günün oyunu güncellendi');
      fetchCurrentSelection();
    } catch (error) {
      console.error('Error saving selection:', error);
      toast.error('Kaydedilirken hata oluştu');
    } finally {
      setSaving(false);
    }
  };

  const categories = useMemo(
    () => [...new Set(games.map((g) => g.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr')),
    [games]
  );

  const filteredGames = useMemo(() => {
    const q = norm(searchTerm.trim());
    return games.filter(
      (game) => (categoryFilter === 'all' || game.category === categoryFilter) && norm(game.name).includes(q)
    );
  }, [games, searchTerm, categoryFilter]);

  const selectedGame = games.find((g) => g.id == selectedGameId);
  const dirty =
    String(selectedGameId || '') !== String(currentSelection?.game_id || '') ||
    customTitle !== (currentSelection?.custom_title || '') ||
    customDescription !== (currentSelection?.custom_description || '');

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="animate-spin text-orange-500" size={24} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <AdminToolbar
        search={
          <AdminSearchInput
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Listede oyun ara..."
          />
        }
        filters={
          <AdminFilterSelect value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Kategori filtresi">
            <option value="all">Tüm kategoriler</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </AdminFilterSelect>
        }
        onClear={() => {
          setSearchTerm('');
          setCategoryFilter('all');
        }}
        hasActiveFilters={searchTerm !== '' || categoryFilter !== 'all'}
        resultCount={filteredGames.length}
      />

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Sol: Oyun listesi */}
        <AdminCard padding={false}>
          <div className="flex items-center justify-between gap-2 border-b border-warm-200/70 px-3 py-2">
            <h3 className="text-[13px] font-bold text-charcoal-900">Oyun seçin</h3>
            <span className="flex items-center gap-1 text-xs text-warm-500">
              <Sparkles size={12} />
              Satıra tıklayarak seçin, sonra kaydedin.
            </span>
          </div>
          <div className="max-h-[360px] overflow-y-auto lg:max-h-[560px]">
            {filteredGames.length > 0 ? (
              <ul className="divide-y divide-warm-100">
                {filteredGames.map((game) => {
                  const on = selectedGameId == game.id;
                  const live = currentSelection?.game_id == game.id;
                  return (
                    <li key={game.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedGameId(game.id)}
                        className={`flex w-full items-center gap-2.5 px-3 py-1.5 text-left transition-colors ${
                          on ? 'bg-orange-50' : 'hover:bg-[#fbfaf8]'
                        }`}
                      >
                        {game.image ? (
                          <img loading="lazy" width="48" height="32" src={game.image} alt="" className="h-8 w-12 shrink-0 rounded-md bg-warm-100 object-cover" />
                        ) : (
                          <span className="grid h-8 w-12 shrink-0 place-items-center rounded-md bg-warm-100 text-warm-400">
                            <Gamepad2 size={14} />
                          </span>
                        )}
                        <span className={`min-w-0 flex-1 truncate text-[13px] font-semibold ${on ? 'text-orange-800' : 'text-charcoal-900'}`}>
                          {game.name}
                        </span>
                        {live && (
                          <AdminBadge tone="green" dot>
                            Yayında
                          </AdminBadge>
                        )}
                        {game.category && <AdminBadge tone="gray">{game.category}</AdminBadge>}
                        <span
                          className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
                            on ? 'border-orange-500 bg-orange-500 text-white' : 'border-warm-300 text-transparent'
                          }`}
                        >
                          <Check size={12} strokeWidth={3} />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="p-6 text-center text-xs text-warm-500">Oyun bulunamadı</div>
            )}
          </div>
        </AdminCard>

        {/* Sağ: Aktif seçim + form */}
        <div className="space-y-3 lg:sticky lg:top-3">
          <AdminCard>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-[13px] font-bold text-charcoal-900">
                <Sparkles className="text-orange-500" size={14} />
                Aktif Seçim
              </h3>
              {currentSelection && (
                <span className="flex items-center gap-1 text-xs text-warm-500">
                  <Calendar size={12} />
                  {new Date(currentSelection.created_at).toLocaleDateString('tr-TR')}
                </span>
              )}
            </div>
            {currentSelection ? (
              <div className="flex gap-3">
                <img
                  loading="lazy"
                  width="96"
                  height="64"
                  src={currentSelection.game?.image}
                  alt={currentSelection.game?.name}
                  className="h-16 w-24 shrink-0 rounded-md bg-warm-100 object-cover"
                />
                <div className="min-w-0">
                  <AdminBadge tone="orange">GÜNÜN OYUNU</AdminBadge>
                  <div className="mt-1 truncate text-[13px] font-bold text-charcoal-900">
                    {currentSelection.custom_title || currentSelection.game?.name}
                  </div>
                  <p className="line-clamp-2 text-xs text-warm-500">
                    {currentSelection.custom_description || 'Oyunun orijinal açıklaması kullanılacak.'}
                  </p>
                </div>
              </div>
            ) : (
              <p className="py-4 text-center text-xs text-warm-500">Henüz bir oyun seçilmemiş.</p>
            )}
          </AdminCard>

          <AdminCard>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSave();
              }}
            >
              <AdminFormSection title="Seçilen oyun">
                {selectedGame ? (
                  <div className="flex items-center gap-2.5 rounded-lg border border-orange-200 bg-orange-50/60 px-2.5 py-2">
                    {selectedGame.image && (
                      <img src={selectedGame.image} alt="" width="40" height="28" className="h-7 w-10 shrink-0 rounded object-cover" />
                    )}
                    <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-orange-900">{selectedGame.name}</span>
                    {selectedGame.category && <span className="text-xs text-orange-700/80">{selectedGame.category}</span>}
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-warm-300 px-3 py-2.5 text-xs text-warm-500">
                    Soldaki listeden bir oyun seçin.
                  </p>
                )}
              </AdminFormSection>

              <AdminFormSection title="Özel metinler" description="Boş bırakılırsa oyunun kendi adı ve açıklaması kullanılır.">
                <AdminField label="Özel Başlık (İsteğe Bağlı)">
                  <input
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="Örn: Haftanın En Çok Oynanan Oyunu"
                    className={adminInput}
                  />
                </AdminField>
                <AdminField label="Özel Açıklama (İsteğe Bağlı)">
                  <textarea
                    value={customDescription}
                    onChange={(e) => setCustomDescription(e.target.value)}
                    placeholder="Oyunun orijinal açıklamasını ezmek için buraya yazın..."
                    rows={4}
                    className={`${adminInput} resize-y`}
                  />
                </AdminField>
              </AdminFormSection>

              <div className="flex items-center justify-between gap-2 border-t border-warm-200/70 pt-3">
                {dirty ? (
                  <AdminBadge tone="amber" dot>
                    Kaydedilmemiş değişiklik
                  </AdminBadge>
                ) : (
                  <a
                    href="/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-warm-500 hover:text-orange-600"
                  >
                    Sitede gör <ExternalLink size={12} />
                  </a>
                )}
                <Button type="submit" variant="primary" size="md" iconLeft={Save} loading={saving} disabled={!selectedGameId}>
                  {saving ? 'Kaydediliyor...' : 'Seçimi Kaydet'}
                </Button>
              </div>
            </form>
          </AdminCard>
        </div>
      </div>
    </div>
  );
}
