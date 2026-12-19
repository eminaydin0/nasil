import { useState, useEffect, useMemo } from 'react';
import {
  RefreshCw,
  Loader2,
  Gift,
  ExternalLink,
  Clock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../../lib/supabase';
import { syncFreeGamesFromApi, getLastSyncLog } from '../../lib/freeGamesSync';
import { GAMERPOWER_FILTERS } from '../../lib/gamerPower';
import { formatGiveawayEndDate } from '../../lib/gamerPower';
import { Button } from '../ui';
import {
  AdminToolbar,
  AdminFilterSelect,
  AdminSearchInput,
  AdminTableWrap,
  AdminPagination,
  AdminBadge,
  AdminIconButton,
  AdminEmpty,
  AdminCard,
} from './adminUi';
import { usePagination } from './usePagination';

const DAY = 24 * 60 * 60 * 1000;
const norm = (s) => (s || '').toLocaleLowerCase('tr-TR');

/** Bitiş tarihine göre durum: geçmiş / yakında bitiyor / tarihsiz */
function endInfo(endDate) {
  if (!endDate || endDate === 'N/A') return null;
  const t = new Date(endDate).getTime();
  if (Number.isNaN(t)) return null;
  const diff = t - Date.now();
  if (diff < 0) return { expired: true };
  return { daysLeft: Math.ceil(diff / DAY) };
}

const splitPlatforms = (p) =>
  (p || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

function FreeGamesManager() {
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState(null);
  const [platformFilter, setPlatformFilter] = useState('all');

  // Liste filtreleri (yalnızca tabloyu süzer, senkronizasyonu etkilemez)
  const [search, setSearch] = useState('');
  const [listPlatform, setListPlatform] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const loadGames = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('free_games')
        .select('*')
        .order('synced_at', { ascending: false });

      if (error) throw error;
      setGames(data || []);
    } catch (err) {
      console.error(err);
      toast.error('Ücretsiz oyunlar yüklenemedi. SQL tablosu oluşturuldu mu?');
      setGames([]);
    } finally {
      setLoading(false);
    }
  };

  const loadLastSync = async () => {
    const log = await getLastSyncLog();
    setLastSync(log);
  };

  useEffect(() => {
    loadGames();
    loadLastSync();
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const query = GAMERPOWER_FILTERS[platformFilter] || GAMERPOWER_FILTERS.all;
      const { count } = await syncFreeGamesFromApi(query);
      toast.success(`${count} ücretsiz oyun güncellendi!`);
      await loadGames();
      await loadLastSync();
    } catch (err) {
      console.error(err);
      toast.error(
        err.message?.includes('Failed to fetch')
          ? 'API erişilemedi (CORS). Edge Function kullanın veya ağ bağlantısını kontrol edin.'
          : `Senkronizasyon hatası: ${err.message}`
      );
    } finally {
      setSyncing(false);
    }
  };

  const activeCount = games.filter((g) => g.is_active).length;
  const expiredCount = games.filter((g) => endInfo(g.end_date)?.expired).length;

  const platforms = useMemo(
    () => [...new Set(games.flatMap((g) => splitPlatforms(g.platform)))].sort((a, b) => a.localeCompare(b, 'tr')),
    [games]
  );

  const filtered = useMemo(() => {
    const q = norm(search.trim());
    return games.filter((g) => {
      if (listPlatform !== 'all' && !splitPlatforms(g.platform).includes(listPlatform)) return false;
      if (statusFilter === 'active' && !g.is_active) return false;
      if (statusFilter === 'passive' && g.is_active) return false;
      if (statusFilter === 'expired' && !endInfo(g.end_date)?.expired) return false;
      if (q && !norm(g.title).includes(q) && !norm(g.platform).includes(q)) return false;
      return true;
    });
  }, [games, search, listPlatform, statusFilter]);

  const hasActiveFilters = search.trim() !== '' || listPlatform !== 'all' || statusFilter !== 'all';
  const pager = usePagination(filtered, { resetKey: `${search}|${listPlatform}|${statusFilter}` });

  if (loading && games.length === 0) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="animate-spin text-orange-500" size={24} />
      </div>
    );
  }

  const syncOk = lastSync?.status === 'success';

  return (
    <div className="space-y-3">
      {/* Senkronizasyon */}
      <AdminCard className="!p-3">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <span
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                !lastSync ? 'bg-warm-100 text-warm-500' : syncOk ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
              }`}
            >
              {!lastSync || syncOk ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-charcoal-900">Son senkronizasyon</p>
              {lastSync ? (
                <p className="flex flex-wrap items-center gap-x-1 text-xs text-warm-500">
                  <Clock size={12} />
                  {new Date(lastSync.created_at).toLocaleString('tr-TR')} — {lastSync.synced_count} kayıt —{' '}
                  <span className={syncOk ? '' : 'text-amber-700'}>{lastSync.message}</span>
                </p>
              ) : (
                <p className="text-xs text-warm-500">Henüz senkronizasyon yapılmadı.</p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-warm-600">
              Kaynak
              <select
                value={platformFilter}
                onChange={(e) => setPlatformFilter(e.target.value)}
                aria-label="Senkronize edilecek platform"
                className="h-9 rounded-lg border border-warm-200 bg-white px-2.5 text-[13px] font-semibold text-charcoal-900 hover:border-warm-300 focus:outline-none"
              >
                <option value="all">Tüm platformlar</option>
                <option value="pc">PC</option>
                <option value="steam">Steam</option>
                <option value="epic">Epic Games</option>
                <option value="gog">GOG</option>
              </select>
            </label>
            <Button
              type="button"
              variant="primary"
              size="md"
              iconLeft={syncing ? undefined : RefreshCw}
              loading={syncing}
              onClick={handleSync}
              disabled={syncing}
            >
              {syncing ? 'Güncelleniyor…' : 'Ücretsiz Oyunları Güncelle'}
            </Button>
          </div>
        </div>
      </AdminCard>

      {games.length === 0 ? (
        <AdminEmpty
          icon={Gift}
          title="Henüz veri yok"
          description={
            <>
              Önce <code className="text-[11px]">create-free-games-table.sql</code> çalıştırın, sonra güncelle butonuna basın.
            </>
          }
        />
      ) : (
        <>
          <AdminToolbar
            search={<AdminSearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Oyun adı veya platform ara…" />}
            filters={
              <>
                <AdminFilterSelect value={listPlatform} onChange={(e) => setListPlatform(e.target.value)} aria-label="Platform filtresi">
                  <option value="all">Tüm platformlar</option>
                  {platforms.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </AdminFilterSelect>
                <AdminFilterSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Durum filtresi">
                  <option value="all">Tüm durumlar</option>
                  <option value="active">Aktif ({activeCount})</option>
                  <option value="passive">Pasif ({games.length - activeCount})</option>
                  <option value="expired">Süresi dolmuş ({expiredCount})</option>
                </AdminFilterSelect>
              </>
            }
            onClear={() => {
              setSearch('');
              setListPlatform('all');
              setStatusFilter('all');
            }}
            hasActiveFilters={hasActiveFilters}
            resultCount={filtered.length}
            actions={
              <a
                href="/ucretsiz-oyunlar"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-warm-200 bg-white px-3 text-[13px] font-semibold text-charcoal-900 transition-colors hover:bg-warm-50"
              >
                Sitede gör
                <ExternalLink size={13} />
              </a>
            }
          />

          <AdminTableWrap footer={<AdminPagination {...pager} />}>
            <table className="min-w-[760px]">
              <thead>
                <tr>
                  <th>Oyun</th>
                  <th>Platform</th>
                  <th>Değer</th>
                  <th>Bitiş</th>
                  <th>Durum</th>
                  <th className="text-right">Link</th>
                </tr>
              </thead>
              <tbody>
                {pager.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="!py-10 text-center text-warm-500">
                      Filtreye uyan oyun yok.
                    </td>
                  </tr>
                )}
                {pager.items.map((game) => {
                  const end = endInfo(game.end_date);
                  const plats = splitPlatforms(game.platform);
                  return (
                    <tr key={game.id}>
                      <td>
                        <div className="flex min-w-0 items-center gap-3">
                          {game.image ? (
                            <img
                              loading="lazy"
                              width="56"
                              height="36"
                              src={game.image}
                              alt=""
                              className="h-9 w-14 shrink-0 rounded-md bg-warm-100 object-cover"
                            />
                          ) : (
                            <span className="grid h-9 w-14 shrink-0 place-items-center rounded-md bg-warm-100 text-warm-400">
                              <Gift size={14} />
                            </span>
                          )}
                          <span className="line-clamp-2 max-w-[420px] font-semibold text-charcoal-900">{game.title}</span>
                        </div>
                      </td>
                      <td>
                        <div className="flex items-center gap-1" title={game.platform}>
                          {plats.slice(0, 2).map((p) => (
                            <AdminBadge key={p} tone="gray">
                              {p}
                            </AdminBadge>
                          ))}
                          {plats.length > 2 && <AdminBadge tone="gray">+{plats.length - 2}</AdminBadge>}
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        {game.worth && game.worth !== 'N/A' ? (
                          <span className="font-bold text-emerald-700">{game.worth}</span>
                        ) : (
                          <span className="text-xs text-warm-400">{game.worth || '—'}</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        <div className={`text-xs ${end?.expired ? 'text-rose-600' : 'text-warm-600'}`}>
                          {formatGiveawayEndDate(game.end_date)}
                        </div>
                        {end?.expired ? (
                          <AdminBadge tone="red" className="mt-0.5">
                            Süresi doldu
                          </AdminBadge>
                        ) : end && end.daysLeft <= 3 ? (
                          <AdminBadge tone="amber" className="mt-0.5">
                            {end.daysLeft} gün kaldı
                          </AdminBadge>
                        ) : null}
                      </td>
                      <td>
                        <AdminBadge tone={game.is_active ? 'green' : 'gray'} dot>
                          {game.is_active ? 'Aktif' : 'Pasif'}
                        </AdminBadge>
                      </td>
                      <td className="text-right">
                        {game.open_giveaway_url && (
                          <AdminIconButton icon={ExternalLink} label="Mağazada aç" tone="brand" href={game.open_giveaway_url} />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </AdminTableWrap>
        </>
      )}

      <p className="px-1 text-xs text-warm-500">
        <span className="font-semibold text-warm-700">Otomasyon (ileri seviye):</span> Perşembe 18:00 için Supabase Edge Function + pg_cron
        kurulumu: <code className="text-[11px]">supabase/functions/sync-free-games</code> dosyasına bakın.
      </p>
    </div>
  );
}

export default FreeGamesManager;
