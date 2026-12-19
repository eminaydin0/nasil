import { useState, useMemo } from 'react';
import { RefreshCw, Loader2, Tag, ExternalLink, ArrowUpDown } from 'lucide-react';
import { useDeals } from '../../hooks/useDeals';
import { DEAL_STORES, formatUsd } from '../../lib/cheapShark';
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
} from './adminUi';
import { usePagination } from './usePagination';

const SORT_OPTIONS = [
  { value: 'Deal Rating', label: 'Önerilen' },
  { value: 'Savings', label: 'En çok indirim' },
  { value: 'Price', label: 'En ucuz' },
  { value: 'Metacritic', label: 'En yüksek puan' },
];

const SAVINGS_OPTIONS = [
  { value: 'all', label: 'Tüm indirimler' },
  { value: '50', label: '%50 ve üzeri' },
  { value: '75', label: '%75 ve üzeri' },
  { value: '90', label: '%90 ve üzeri' },
  { value: 'free', label: 'Yalnız ücretsiz' },
];

const norm = (s) => (s || '').toLocaleLowerCase('tr-TR');

function savingsTone(s) {
  if (s >= 75) return 'red';
  if (s >= 50) return 'orange';
  return 'amber';
}

function DealsManager() {
  const [storeID, setStoreID] = useState('');
  const [sortBy, setSortBy] = useState('Deal Rating');
  const { deals, loading, error, refetch } = useDeals({ storeID, sortBy });

  // İstemci tarafı süzgeçler (gelen liste üzerinde)
  const [search, setSearch] = useState('');
  const [minSavings, setMinSavings] = useState('all');

  const filtered = useMemo(() => {
    const q = norm(search.trim());
    return deals.filter((d) => {
      if (minSavings === 'free' && d.salePrice !== 0) return false;
      if (minSavings !== 'all' && minSavings !== 'free' && !(d.savings >= Number(minSavings))) return false;
      if (q && !norm(d.title).includes(q) && !norm(d.storeName).includes(q)) return false;
      return true;
    });
  }, [deals, search, minSavings]);

  const hasActiveFilters = search.trim() !== '' || minSavings !== 'all' || storeID !== '';
  const pager = usePagination(filtered, { resetKey: `${search}|${minSavings}|${storeID}|${sortBy}` });

  return (
    <div className="space-y-3">
      <AdminToolbar
        search={<AdminSearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Oyun veya mağaza ara…" />}
        filters={
          <>
            <AdminFilterSelect value={storeID} onChange={(e) => setStoreID(e.target.value)} aria-label="Mağaza filtresi">
              {DEAL_STORES.map((store) => (
                <option key={store.id || 'all'} value={store.id}>
                  {store.id ? store.label : 'Tüm mağazalar'}
                </option>
              ))}
            </AdminFilterSelect>
            <AdminFilterSelect value={minSavings} onChange={(e) => setMinSavings(e.target.value)} aria-label="İndirim filtresi">
              {SAVINGS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </AdminFilterSelect>
            <div className="relative min-w-[9rem] flex-1 sm:flex-none">
              <ArrowUpDown size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-warm-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sıralama"
                className="h-9 w-full appearance-none rounded-lg border border-warm-200 bg-white pl-8 pr-3 text-[13px] font-semibold text-charcoal-900 hover:border-warm-300 focus:outline-none"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </>
        }
        onClear={() => {
          setSearch('');
          setMinSavings('all');
          setStoreID('');
        }}
        hasActiveFilters={hasActiveFilters}
        resultCount={loading || error ? null : filtered.length}
        actions={
          <>
            <a
              href="/indirimler"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-warm-200 bg-white px-3 text-[13px] font-semibold text-charcoal-900 transition-colors hover:bg-warm-50"
            >
              Sitede gör
              <ExternalLink size={13} />
            </a>
            <Button
              type="button"
              variant="primary"
              size="md"
              iconLeft={loading ? undefined : RefreshCw}
              loading={loading}
              onClick={refetch}
              disabled={loading}
            >
              {loading ? 'Yükleniyor…' : 'Yenile'}
            </Button>
          </>
        }
      />

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin text-orange-500" size={24} />
        </div>
      ) : error ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
          İndirimler yüklenemedi: {error}
        </div>
      ) : deals.length === 0 ? (
        <AdminEmpty icon={Tag} title="Bu filtreye uygun indirim yok" />
      ) : (
        <AdminTableWrap footer={<AdminPagination {...pager} />}>
          <table className="min-w-[760px]">
            <thead>
              <tr>
                <th>Oyun</th>
                <th>Mağaza</th>
                <th>İndirim</th>
                <th>Fiyat</th>
                <th>Puan</th>
                <th className="text-right">Link</th>
              </tr>
            </thead>
            <tbody>
              {pager.items.length === 0 && (
                <tr>
                  <td colSpan={6} className="!py-10 text-center text-warm-500">
                    Bu filtreye uygun indirim yok
                  </td>
                </tr>
              )}
              {pager.items.map((deal) => (
                <tr key={deal.id}>
                  <td>
                    <div className="flex min-w-0 items-center gap-3">
                      {deal.image ? (
                        <img
                          loading="lazy"
                          width="56"
                          height="36"
                          src={deal.image}
                          alt=""
                          onError={(e) => {
                            e.currentTarget.style.visibility = 'hidden';
                          }}
                          className="h-9 w-14 shrink-0 rounded-md bg-warm-100 object-cover"
                        />
                      ) : (
                        <span className="grid h-9 w-14 shrink-0 place-items-center rounded-md bg-warm-100 text-warm-400">
                          <Tag size={14} />
                        </span>
                      )}
                      <span className="line-clamp-2 max-w-[360px] font-semibold text-charcoal-900">{deal.title}</span>
                    </div>
                  </td>
                  <td>
                    <AdminBadge tone="gray">{deal.storeName}</AdminBadge>
                  </td>
                  <td>
                    {deal.savings > 0 ? (
                      <AdminBadge tone={savingsTone(deal.savings)}>-%{deal.savings}</AdminBadge>
                    ) : (
                      <span className="text-warm-400">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap">
                    <span className="font-bold text-orange-600">
                      {deal.salePrice === 0 ? 'Ücretsiz' : formatUsd(deal.salePrice)}
                    </span>
                    {deal.normalPrice > deal.salePrice && (
                      <span className="ml-1.5 text-xs text-warm-400 line-through">{formatUsd(deal.normalPrice)}</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-xs text-warm-600">
                    {deal.metacritic != null ? (
                      <AdminBadge tone={deal.metacritic >= 75 ? 'green' : deal.metacritic >= 50 ? 'amber' : 'red'}>MC {deal.metacritic}</AdminBadge>
                    ) : deal.steamRatingPercent != null ? (
                      `%${deal.steamRatingPercent} Steam`
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="text-right">
                    {deal.url && <AdminIconButton icon={ExternalLink} label="Mağazada aç" tone="brand" href={deal.url} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableWrap>
      )}
    </div>
  );
}

export default DealsManager;
