import { Fragment, useMemo, useState } from 'react';
import { ChevronDown, LogOut, X } from 'lucide-react';
import {
  AdminToolbar,
  AdminSearchInput,
  AdminFilterSelect,
  AdminTabs,
  AdminTableWrap,
  AdminPagination,
} from '../adminUi';
import { usePagination } from '../usePagination';
import { isLive } from '../../../lib/visits';
import { EmptyRow, SectionTitle } from './analyticsUi';
import { formatDuration } from './format';
import VisitStatus from './VisitStatus';
import { DEVICES, clock, dayLabel, pageLabel, whoOf } from './visitFormat';

const COLS = 6;

const FILTERS = [
  { id: 'all', label: 'Hepsi', test: () => true },
  { id: 'live', label: 'Şu an sitede', test: (v) => isLive(v) },
  { id: 'members', label: 'Üyeler', test: (v) => v.userId },
  { id: 'multi', label: 'Gezenler', test: (v) => !v.bounced },
  { id: 'single', label: 'Tek sayfada çıkanlar', test: (v) => v.bounced },
];

/** Ziyaretin adım adım dökümü: saat, sayfa, o sayfada geçen süre. */
function VisitTimeline({ visit, games }) {
  return (
    <ol className="max-h-72 space-y-1 overflow-y-auto text-[13px]">
      {visit.steps.map((s) => (
        <li key={`${s.at}-${s.path}`} className="flex items-baseline gap-3">
          <span className="w-11 shrink-0 tabular-nums text-warm-500">{clock(s.at)}</span>
          <a
            href={s.path}
            target="_blank"
            rel="noreferrer"
            className="min-w-0 truncate font-medium text-charcoal-900 hover:text-orange-600"
          >
            {pageLabel(s.path, games)}
          </a>
          <span className="shrink-0 tabular-nums text-warm-500">{formatDuration(s.sec)}</span>
        </li>
      ))}
      {!isLive(visit) && (
        <li className="flex items-center gap-3 text-warm-500">
          <span className="w-11 shrink-0 tabular-nums">{clock(visit.lastAt)}</span>
          <LogOut size={13} /> Siteden çıktı
        </li>
      )}
    </ol>
  );
}

function VisitRow({ visit, games, expanded, onToggle }) {
  const device = DEVICES[visit.device];
  const route = visit.steps.map((s) => pageLabel(s.path, games));
  const shown = route.length > 4 ? [...route.slice(0, 2), `+${route.length - 3} sayfa`, route.at(-1)] : route;

  return (
    <Fragment>
      <tr onClick={onToggle} className="cursor-pointer" data-selected={expanded ? 'true' : undefined}>
        <td className="whitespace-nowrap">
          <p className="font-bold tabular-nums">{clock(visit.startedAt)}</p>
          <p className="text-[11px] text-warm-500">{dayLabel(visit.startedAt)}</p>
        </td>
        <td className="w-full max-w-0">
          <p className="truncate font-semibold" title={route.join(' → ')}>
            {shown.join(' → ')}
          </p>
          <p className="truncate text-[11px] text-warm-500">
            {whoOf(visit)}
            <span className="md:hidden"> · {visit.from}</span>
          </p>
        </td>
        <td className="hidden md:table-cell">
          <p className="max-w-[12rem] truncate">{visit.from}</p>
          {device && (
            <p className="flex items-center gap-1 text-[11px] text-warm-500">
              <device.icon size={12} /> {device.label}
            </p>
          )}
        </td>
        <td className="whitespace-nowrap text-right tabular-nums">
          <p className="font-semibold">{formatDuration(visit.duration)}</p>
          <p className="text-[11px] text-warm-500 sm:hidden">
            {isLive(visit) ? 'şu an sitede' : `çıktı ${clock(visit.lastAt)}`}
          </p>
        </td>
        <td className="hidden sm:table-cell">
          <VisitStatus visit={visit} />
        </td>
        <td className="w-8 !pl-0 text-warm-400">
          <button type="button" aria-expanded={expanded} aria-label="Adım adım göster" className="block">
            <ChevronDown size={15} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
          </button>
        </td>
      </tr>
      {expanded && (
        <tr className="!bg-[#faf9f7]">
          <td colSpan={COLS} className="!py-3">
            <VisitTimeline visit={visit} games={games} />
          </td>
        </tr>
      )}
    </Fragment>
  );
}

export default function AnalyticsVisitorsSection({ sessions, games = [], page, onPageChange }) {
  const [expandedId, setExpandedId] = useState(null);
  const [filter, setFilter] = useState('all');
  const [from, setFrom] = useState('all');
  const [device, setDevice] = useState('all');
  const [query, setQuery] = useState('');

  const sources = useMemo(() => [...new Set(sessions.map((v) => v.from))].sort((a, b) => a.localeCompare(b, 'tr')), [sessions]);

  // Durum sekmesi dışındaki süzgeçler; sekme sayıları bu listeden gelir
  const matching = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    return sessions.filter(
      (v) =>
        (!page || v.steps.some((s) => s.path === page)) &&
        (from === 'all' || v.from === from) &&
        (device === 'all' || v.device === device) &&
        (!q ||
          [whoOf(v), v.from, ...v.steps.flatMap((s) => [s.path, pageLabel(s.path, games)])]
            .join(' ')
            .toLocaleLowerCase('tr-TR')
            .includes(q))
    );
  }, [sessions, page, from, device, query, games]);

  const filtered = useMemo(() => matching.filter(FILTERS.find((f) => f.id === filter).test), [matching, filter]);
  const pager = usePagination(filtered, { resetKey: `${filter}|${from}|${device}|${query}|${page}` });

  const clear = () => {
    setFilter('all');
    setFrom('all');
    setDevice('all');
    setQuery('');
    onPageChange(null);
  };

  return (
    <div>
      <SectionTitle
        title="Kim girdi, nereleri gezdi, ne zaman çıktı?"
        description="En yeni üstte. Hangi sayfada ne kadar kaldığını görmek için satıra tıkla"
      />
      <div className="space-y-2">
        {page && (
          <button
            type="button"
            onClick={() => onPageChange(null)}
            className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-[13px] font-semibold text-orange-700"
          >
            <span className="truncate">Yalnız “{pageLabel(page, games)}” sayfasına girenler</span>
            <X size={14} className="shrink-0" aria-label="Süzgeci kaldır" />
          </button>
        )}
        <AdminToolbar
          search={
            <AdminSearchInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Sayfa, kaynak veya e-posta ara…"
            />
          }
          filters={
            <>
              <AdminTabs
                tabs={FILTERS.map(({ id, label, test }) => ({ id, label, count: matching.filter(test).length }))}
                value={filter}
                onChange={setFilter}
                className="[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              />
              <AdminFilterSelect value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Nereden geldi">
                <option value="all">Her yerden</option>
                {sources.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </AdminFilterSelect>
              <AdminFilterSelect value={device} onChange={(e) => setDevice(e.target.value)} aria-label="Cihaz">
                <option value="all">Tüm cihazlar</option>
                {Object.entries(DEVICES).map(([id, d]) => (
                  <option key={id} value={id}>
                    {d.label}
                  </option>
                ))}
              </AdminFilterSelect>
            </>
          }
          onClear={clear}
          hasActiveFilters={filter !== 'all' || from !== 'all' || device !== 'all' || query !== '' || Boolean(page)}
          resultCount={filtered.length}
        />

        <AdminTableWrap footer={<AdminPagination {...pager} />}>
          <table>
            <thead>
              <tr>
                <th>Girdi</th>
                <th>Gezdiği sayfalar</th>
                <th className="hidden md:table-cell">Nereden geldi</th>
                <th className="!text-right">Kaldı</th>
                <th className="hidden sm:table-cell">Durum</th>
                <th className="w-8" aria-label="Detay" />
              </tr>
            </thead>
            <tbody>
              {pager.items.length ? (
                pager.items.map((visit) => (
                  <VisitRow
                    key={visit.id}
                    visit={visit}
                    games={games}
                    expanded={expandedId === visit.id}
                    onToggle={() => setExpandedId((id) => (id === visit.id ? null : visit.id))}
                  />
                ))
              ) : (
                <EmptyRow colSpan={COLS}>{sessions.length ? 'Bu filtrede ziyaret yok' : 'Bu dönemde ziyaret yok'}</EmptyRow>
              )}
            </tbody>
          </table>
        </AdminTableWrap>
      </div>
    </div>
  );
}
