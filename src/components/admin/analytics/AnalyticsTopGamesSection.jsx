import { useMemo, useState } from 'react';
import { Eye, MessageCircle } from 'lucide-react';
import { AdminToolbar, AdminSearchInput, AdminTabs, AdminTableWrap, AdminPagination } from '../adminUi';
import { usePagination } from '../usePagination';
import RankBadge from './RankBadge';
import { getShare, getTotal, sortByDesc } from './rankingUtils';
import { ShareBar, EmptyRow, SectionTitle } from './analyticsUi';
import { fmt } from './format';

const SORT_TABS = [
  { id: 'views', label: 'Görüntülenme' },
  { id: 'comments', label: 'Yorum' },
];

export default function AnalyticsTopGamesSection({ topGames }) {
  const [sortBy, setSortBy] = useState('views');
  const [query, setQuery] = useState('');

  const metricKey = sortBy === 'views' ? 'views' : 'comments';
  const sorted = useMemo(
    () => sortByDesc(topGames, metricKey).map((g, i) => ({ ...g, rank: i + 1 })),
    [topGames, metricKey]
  );

  const totalValue = getTotal(sorted, metricKey);
  const maxValue = sorted[0]?.[metricKey] || 1;

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (!q) return sorted;
    return sorted.filter((g) => String(g.name || '').toLocaleLowerCase('tr-TR').includes(q));
  }, [sorted, query]);

  const pager = usePagination(filtered, { resetKey: `${sortBy}|${query}` });

  const active = 'font-bold text-charcoal-900';
  const passive = 'text-warm-600';

  return (
    <div>
      <SectionTitle title="En popüler oyunlar" description="Seçili metriğe göre sıralanmış lider tablosu" />
      <div className="space-y-2">
        <AdminToolbar
          search={<AdminSearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Oyun ara…" />}
          filters={<AdminTabs tabs={SORT_TABS} value={sortBy} onChange={setSortBy} />}
          onClear={() => setQuery('')}
          hasActiveFilters={query !== ''}
          resultCount={filtered.length}
        />

        <AdminTableWrap footer={<AdminPagination {...pager} />}>
          <table>
            <thead>
              <tr>
                <th className="w-12">#</th>
                <th>Oyun</th>
                <th className="!text-right">
                  <span className="inline-flex items-center gap-1">
                    <Eye size={12} /> Görüntülenme
                  </span>
                </th>
                <th className="!text-right">
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle size={12} /> Yorum
                  </span>
                </th>
                <th className="hidden w-48 sm:table-cell">Pay</th>
              </tr>
            </thead>
            <tbody>
              {pager.items.length ? (
                pager.items.map((game) => {
                  const value = game[metricKey];
                  return (
                    <tr key={game.id}>
                      <td>
                        <RankBadge rank={game.rank} size="sm" />
                      </td>
                      <td className="max-w-0 w-full">
                        <div className="flex items-center gap-2.5">
                          {game.image ? (
                            <img
                              width="32"
                              height="32"
                              src={game.image}
                              alt=""
                              loading="lazy"
                              className="h-8 w-8 shrink-0 rounded-md object-cover ring-1 ring-warm-200/70"
                            />
                          ) : (
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-warm-100 text-xs font-bold text-warm-400">
                              ?
                            </span>
                          )}
                          <span className="truncate font-semibold">{game.name}</span>
                        </div>
                      </td>
                      <td className={`text-right tabular-nums ${sortBy === 'views' ? active : passive}`}>{fmt(game.views)}</td>
                      <td className={`text-right tabular-nums ${sortBy === 'comments' ? active : passive}`}>{fmt(game.comments)}</td>
                      <td className="hidden sm:table-cell">
                        <ShareBar value={value} max={maxValue} share={getShare(value, totalValue)} />
                      </td>
                    </tr>
                  );
                })
              ) : (
                <EmptyRow colSpan={5}>{sorted.length ? 'Aramaya uyan oyun yok' : 'Henüz veri yok'}</EmptyRow>
              )}
            </tbody>
          </table>
        </AdminTableWrap>
      </div>
    </div>
  );
}
