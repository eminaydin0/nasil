import { useMemo, useState } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Download,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Star,
  MessageCircle,
  Eye,
  Search,
  ExternalLink,
  Gamepad2,
  CheckSquare,
} from 'lucide-react';
import { Button } from '../ui';
import {
  AdminTableWrap,
  AdminSearchInput,
  AdminToolbar,
  AdminFilterSelect,
  AdminPagination,
  AdminBadge,
  AdminIconButton,
  AdminBulkBar,
  AdminBulkButton,
  AdminEmpty,
} from './adminUi';
import { usePagination } from './usePagination';

const DIFFICULTY_TONE = { Kolay: 'green', Orta: 'amber', Zor: 'red' };

const CHECKBOX = 'h-4 w-4 cursor-pointer rounded border-warm-300 align-middle';

function SortHeader({ column, children, align = 'left', sortBy, sortDirection, onSort }) {
  const active = sortBy === column;
  const Icon = active ? (sortDirection === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <button
      type="button"
      onClick={() => onSort(column)}
      className={`group items-center gap-1 uppercase hover:text-charcoal-900 ${active ? 'text-charcoal-900' : ''} ${
        align === 'right' ? 'flex w-full flex-row-reverse justify-start' : 'inline-flex'
      }`}
    >
      {children}
      <Icon size={12} className={active ? 'text-orange-600' : 'text-warm-300 group-hover:text-warm-500'} />
    </button>
  );
}

function GamesTable({
  games,
  sortedGames,
  selectedGames,
  setSelectedGames,
  sortBy,
  sortDirection,
  onSort,
  onEdit,
  onDelete,
  onBulkDelete,
  onExport,
  onAddNew,
}) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState('all');

  const categories = useMemo(() => {
    const set = new Set(games.map((g) => g.category).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'tr'));
  }, [games]);

  const difficulties = useMemo(() => {
    const set = new Set(games.map((g) => g.difficulty).filter(Boolean));
    return ['Kolay', 'Orta', 'Zor'].filter((d) => set.has(d)).concat([...set].filter((d) => !DIFFICULTY_TONE[d]));
  }, [games]);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr');
    return sortedGames.filter((g) => {
      if (categoryFilter !== 'all' && g.category !== categoryFilter) return false;
      if (difficultyFilter !== 'all' && g.difficulty !== difficultyFilter) return false;
      if (!q) return true;
      return (
        g.name?.toLocaleLowerCase('tr').includes(q) ||
        g.category?.toLocaleLowerCase('tr').includes(q) ||
        g.slug?.toLowerCase().includes(q) ||
        String(g.id) === q
      );
    });
  }, [sortedGames, search, categoryFilter, difficultyFilter]);

  const pager = usePagination(filtered, {
    resetKey: `${search}|${categoryFilter}|${difficultyFilter}|${sortBy}|${sortDirection}`,
  });
  const pageRows = pager.items;

  const hasActiveFilters = Boolean(search) || categoryFilter !== 'all' || difficultyFilter !== 'all';
  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setDifficultyFilter('all');
  };

  // "Tümünü seç" yalnız görünen sayfayı seçer; tüm sonuçlar toplu çubuktan seçilebilir.
  const selectedSet = useMemo(() => new Set(selectedGames), [selectedGames]);
  const pageSelectedCount = pageRows.filter((g) => selectedSet.has(g.id)).length;
  const allPageSelected = pageRows.length > 0 && pageSelectedCount === pageRows.length;
  const somePageSelected = pageSelectedCount > 0 && !allPageSelected;
  const allFilteredSelected = filtered.length > 0 && filtered.every((g) => selectedSet.has(g.id));

  const handleSelectAll = (checked) => {
    const ids = pageRows.map((g) => g.id);
    if (checked) setSelectedGames([...new Set([...selectedGames, ...ids])]);
    else setSelectedGames(selectedGames.filter((id) => !ids.includes(id)));
  };

  const selectAllFiltered = () => {
    setSelectedGames([...new Set([...selectedGames, ...filtered.map((g) => g.id)])]);
  };

  const handleSelectGame = (gameId, checked) => {
    if (checked) setSelectedGames([...selectedGames, gameId]);
    else setSelectedGames(selectedGames.filter((id) => id !== gameId));
  };

  const sortProps = { sortBy, sortDirection, onSort };

  const rowActions = (game) => (
    <div className="inline-flex items-center gap-0.5">
      {game.slug && <AdminIconButton icon={ExternalLink} label="Sitede aç" to={`/oyun/${game.slug}`} />}
      <AdminIconButton icon={Edit2} label="Düzenle" tone="brand" onClick={() => onEdit(game)} />
      <AdminIconButton icon={Trash2} label="Sil" tone="danger" onClick={() => onDelete(game.id)} />
    </div>
  );

  const noResults = (
    <div className="flex flex-col items-center gap-1.5 py-10 text-center text-warm-500">
      <Search size={20} className="text-warm-400" />
      <p className="text-[13px] font-semibold text-charcoal-900">Sonuç bulunamadı</p>
      <p className="text-xs">Arama veya filtreleri değiştirmeyi deneyin.</p>
      {hasActiveFilters && (
        <button type="button" onClick={clearFilters} className="mt-1 text-xs font-semibold text-orange-600 hover:text-orange-700">
          Filtreleri temizle
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-3">
      <AdminToolbar
        search={
          <AdminSearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Oyun adı, kategori, slug veya ID ile ara…"
          />
        }
        filters={
          <>
            <AdminFilterSelect
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Kategori filtresi"
            >
              <option value="all">Tüm kategoriler</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </AdminFilterSelect>
            {difficulties.length > 1 && (
              <AdminFilterSelect
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value)}
                aria-label="Zorluk filtresi"
              >
                <option value="all">Tüm zorluklar</option>
                {difficulties.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </AdminFilterSelect>
            )}
          </>
        }
        onClear={clearFilters}
        hasActiveFilters={hasActiveFilters}
        resultCount={filtered.length}
        actions={
          <>
            <Button type="button" variant="secondary" size="md" iconLeft={Download} onClick={onExport}>
              Yedekle
            </Button>
            <Button type="button" variant="primary" size="md" iconLeft={Plus} onClick={onAddNew}>
              Yeni Oyun
            </Button>
          </>
        }
      />

      {games.length === 0 ? (
        <AdminEmpty
          icon={Gamepad2}
          title="Henüz oyun yok"
          description="İlk oyunu ekleyerek başlayın; kaydettikten sonra sitede görünür."
          action={
            <Button type="button" variant="primary" size="sm" iconLeft={Plus} onClick={onAddNew}>
              Yeni Oyun
            </Button>
          }
        />
      ) : (
        <AdminTableWrap footer={<AdminPagination {...pager} />}>
          {/* Masaüstü tablo */}
          <table className="hidden md:table">
            <thead>
              <tr>
                <th className="w-10">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = somePageSelected;
                    }}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className={CHECKBOX}
                    aria-label="Bu sayfadakileri seç"
                    title="Bu sayfadakileri seç"
                  />
                </th>
                <th className="w-14">
                  <SortHeader {...sortProps} column="id">ID</SortHeader>
                </th>
                <th>
                  <SortHeader {...sortProps} column="name">Oyun</SortHeader>
                </th>
                <th>
                  <SortHeader {...sortProps} column="category">Kategori</SortHeader>
                </th>
                <th className="hidden lg:table-cell">Zorluk</th>
                <th>
                  <SortHeader {...sortProps} column="rating" align="right">
                    Puan
                  </SortHeader>
                </th>
                <th>
                  <SortHeader {...sortProps} column="comments" align="right">
                    Yorum
                  </SortHeader>
                </th>
                <th>
                  <SortHeader {...sortProps} column="views" align="right">
                    Görüntülenme
                  </SortHeader>
                </th>
                <th className="w-28">
                  <span className="flex justify-end">İşlem</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="9">{noResults}</td>
                </tr>
              ) : (
                pageRows.map((game) => {
                  const selected = selectedSet.has(game.id);
                  return (
                    <tr key={game.id} data-selected={selected}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={(e) => handleSelectGame(game.id, e.target.checked)}
                          className={CHECKBOX}
                          aria-label={`${game.name} seç`}
                        />
                      </td>
                      <td className="text-xs font-semibold tabular-nums text-warm-500">#{game.id}</td>
                      <td>
                        <div className="flex min-w-0 items-center gap-2.5">
                          {game.image ? (
                            <img
                              width="48"
                              height="36"
                              src={game.image}
                              alt=""
                              loading="lazy"
                              className="h-9 w-12 shrink-0 rounded-md bg-warm-100 object-cover ring-1 ring-black/5"
                            />
                          ) : (
                            <span className="grid h-9 w-12 shrink-0 place-items-center rounded-md bg-warm-100 text-warm-400">
                              <Gamepad2 size={15} />
                            </span>
                          )}
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onEdit(game)}
                              className="block max-w-[22rem] truncate text-left font-semibold text-charcoal-900 hover:text-orange-600"
                              title="Düzenle"
                            >
                              {game.name}
                            </button>
                            <div className="max-w-[22rem] truncate text-xs text-warm-500">
                              {[game.players, game.slug && `/${game.slug}`].filter(Boolean).join(' · ')}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>{game.category ? <AdminBadge>{game.category}</AdminBadge> : <span className="text-warm-400">—</span>}</td>
                      <td className="hidden lg:table-cell">
                        {game.difficulty ? (
                          <AdminBadge tone={DIFFICULTY_TONE[game.difficulty] || 'gray'} dot>
                            {game.difficulty}
                          </AdminBadge>
                        ) : (
                          <span className="text-warm-400">—</span>
                        )}
                      </td>
                      <td className="text-right tabular-nums">
                        {game.rating > 0 ? (
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <Star size={12} className="fill-amber-400 text-amber-400" />
                            {game.rating.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-warm-400">—</span>
                        )}
                      </td>
                      <td className="text-right tabular-nums text-warm-700">{(game.commentCount || 0).toLocaleString('tr-TR')}</td>
                      <td className="text-right tabular-nums text-warm-700">{(game.views || 0).toLocaleString('tr-TR')}</td>
                      <td className="text-right">{rowActions(game)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {/* Mobil liste */}
          <div className="md:hidden">
            {filtered.length > 0 && (
              <label className="flex items-center gap-2 border-b border-warm-200/70 bg-[#faf9f7] px-3 py-2 text-xs font-semibold text-warm-600">
                <input
                  type="checkbox"
                  checked={allPageSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = somePageSelected;
                  }}
                  onChange={(e) => handleSelectAll(e.target.checked)}
                  className={CHECKBOX}
                />
                Bu sayfadakileri seç
              </label>
            )}
            {filtered.length === 0 ? (
              noResults
            ) : (
              <ul className="divide-y divide-warm-100">
                {pageRows.map((game) => {
                  const selected = selectedSet.has(game.id);
                  return (
                    <li key={game.id} className={`flex items-center gap-2.5 px-3 py-2.5 ${selected ? 'bg-orange-50/70' : ''}`}>
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={(e) => handleSelectGame(game.id, e.target.checked)}
                        className={`${CHECKBOX} shrink-0`}
                        aria-label={`${game.name} seç`}
                      />
                      {game.image ? (
                        <img
                          width="48"
                          height="36"
                          src={game.image}
                          alt=""
                          loading="lazy"
                          className="h-9 w-12 shrink-0 rounded-md bg-warm-100 object-cover ring-1 ring-black/5"
                        />
                      ) : (
                        <span className="grid h-9 w-12 shrink-0 place-items-center rounded-md bg-warm-100 text-warm-400">
                          <Gamepad2 size={15} />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onEdit(game)}
                          className="block w-full truncate text-left text-[13px] font-semibold text-charcoal-900"
                        >
                          {game.name}
                        </button>
                        <div className="mt-0.5 flex items-center gap-2 overflow-hidden text-[11px] text-warm-500">
                          {game.category && <AdminBadge className="max-w-[8rem] truncate">{game.category}</AdminBadge>}
                          <span className="inline-flex items-center gap-0.5 tabular-nums">
                            <Eye size={11} /> {(game.views || 0).toLocaleString('tr-TR')}
                          </span>
                          <span className="inline-flex items-center gap-0.5 tabular-nums">
                            <MessageCircle size={11} /> {game.commentCount || 0}
                          </span>
                          {game.rating > 0 && (
                            <span className="inline-flex items-center gap-0.5 tabular-nums">
                              <Star size={11} className="fill-amber-400 text-amber-400" />
                              {game.rating.toFixed(1)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center">
                        <AdminIconButton icon={Edit2} label="Düzenle" tone="brand" onClick={() => onEdit(game)} />
                        <AdminIconButton icon={Trash2} label="Sil" tone="danger" onClick={() => onDelete(game.id)} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </AdminTableWrap>
      )}

      <AdminBulkBar count={selectedGames.length} onClear={() => setSelectedGames([])}>
        {!allFilteredSelected && filtered.length > pageRows.length && (
          <AdminBulkButton icon={CheckSquare} onClick={selectAllFiltered}>
            Tüm sonuçları seç ({filtered.length})
          </AdminBulkButton>
        )}
        <AdminBulkButton icon={Trash2} tone="danger" onClick={onBulkDelete}>
          Sil
        </AdminBulkButton>
      </AdminBulkBar>
    </div>
  );
}

export default GamesTable;
