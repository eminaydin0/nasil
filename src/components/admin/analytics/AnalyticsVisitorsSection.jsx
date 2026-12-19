import { Fragment, useMemo, useState } from 'react';
import {
  Users,
  Monitor,
  Smartphone,
  Tablet,
  ChevronDown,
  UserRound,
  UserCheck,
  LogOut,
  Search,
} from 'lucide-react';
import { resolvePageLabel } from '../../../utils/analytics';
import {
  AdminToolbar,
  AdminSearchInput,
  AdminFilterSelect,
  AdminTabs,
  AdminTableWrap,
  AdminPagination,
  AdminBadge,
} from '../adminUi';
import { usePagination } from '../usePagination';
import { StatStrip, EmptyRow, SectionTitle } from './analyticsUi';
import { fmt, formatDuration } from './format';

const SOURCE_LABELS = {
  direct: 'Doğrudan',
  search: 'Arama',
  social: 'Sosyal',
  referral: 'Referral',
};

const SOURCE_TONES = {
  direct: 'gray',
  search: 'green',
  social: 'violet',
  referral: 'blue',
};

const DEVICE_ICON = {
  desktop: Monitor,
  mobile: Smartphone,
  tablet: Tablet,
};

const DEVICE_LABELS = {
  desktop: 'Masaüstü',
  mobile: 'Mobil',
  tablet: 'Tablet',
};

function formatWhen(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('tr-TR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function shortSessionId(id = '') {
  if (!id) return '—';
  if (id.length <= 14) return id;
  return `${id.slice(0, 8)}…${id.slice(-4)}`;
}

function hostFromReferrer(referrer) {
  if (!referrer || referrer === 'direct') return 'direct';
  try {
    return new URL(referrer).hostname.replace(/^www\./, '');
  } catch {
    return referrer;
  }
}

function whoOf(session) {
  return session.userEmail || (session.userId ? `Üye ${session.userId.slice(0, 8)}` : 'Anonim ziyaretçi');
}

const COLS = 7;

function SessionRow({ session, games, expanded, onToggle }) {
  const DeviceIcon = DEVICE_ICON[session.device] || Monitor;
  const fromHost = hostFromReferrer(session.referrer);

  return (
    <Fragment>
      <tr onClick={onToggle} className="cursor-pointer" data-selected={expanded ? 'true' : undefined}>
        <td className="max-w-[13rem] sm:max-w-[16rem]">
          <div className="flex items-center gap-2.5">
            <span
              className={`hidden h-7 w-7 shrink-0 place-items-center rounded-lg sm:grid ${
                session.userId ? 'bg-orange-50 text-orange-600' : 'bg-warm-100 text-warm-500'
              }`}
            >
              {session.userId ? <UserRound size={14} /> : <Users size={14} />}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-semibold">{whoOf(session)}</span>
                {session.bounced && <AdminBadge tone="red">Bounce</AdminBadge>}
              </div>
              <p className="truncate text-[11px] text-warm-500">
                {formatWhen(session.startedAt)} · <span className="font-mono">{shortSessionId(session.id)}</span>
              </p>
            </div>
          </div>
        </td>
        <td className="hidden sm:table-cell">
          <AdminBadge tone={SOURCE_TONES[session.source] || 'gray'}>
            {SOURCE_LABELS[session.source] || session.source}
          </AdminBadge>
          <p className="mt-0.5 max-w-[10rem] truncate text-[11px] text-warm-500" title={session.referrer || 'direct'}>
            {fromHost}
          </p>
        </td>
        <td className="hidden md:table-cell">
          <span className="inline-flex items-center gap-1.5 text-warm-700">
            <DeviceIcon size={13} className="text-warm-400" />
            {DEVICE_LABELS[session.device] || session.device}
          </span>
        </td>
        <td className="hidden max-w-[14rem] lg:table-cell">
          <span className="block truncate text-warm-700" title={session.landingPage || '/'}>
            {resolvePageLabel(session.landingPage || '/', games)}
          </span>
        </td>
        <td className="text-right font-semibold tabular-nums">{session.pageViews}</td>
        <td className="whitespace-nowrap text-right tabular-nums text-warm-700">{formatDuration(session.duration)}</td>
        <td className="w-8 !pl-0 text-warm-400">
          <ChevronDown size={15} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </td>
      </tr>

      {expanded && (
        <tr className="!bg-[#faf9f7]">
          <td colSpan={COLS} className="!py-3">
            <div className="grid gap-3 text-xs md:grid-cols-3">
              <div>
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-warm-500">Oturum</p>
                <dl className="grid max-w-[13rem] grid-cols-2 gap-x-3 gap-y-0.5 text-warm-700">
                  <dt>Sayfa</dt>
                  <dd className="text-right font-semibold tabular-nums text-charcoal-900">{session.pageViews}</dd>
                  <dt>Oyun</dt>
                  <dd className="text-right font-semibold tabular-nums text-charcoal-900">{session.gameViews}</dd>
                  <dt>Arama</dt>
                  <dd className="text-right font-semibold tabular-nums text-charcoal-900">{session.searches}</dd>
                  <dt>Yorum</dt>
                  <dd className="text-right font-semibold tabular-nums text-charcoal-900">{session.comments}</dd>
                  <dt>Cihaz</dt>
                  <dd className="text-right text-charcoal-900">{DEVICE_LABELS[session.device] || session.device}</dd>
                </dl>
              </div>
              <div className="min-w-0">
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-warm-500">Kaynak detayı</p>
                <div className="space-y-0.5 text-warm-700">
                  <p className="truncate">Referrer: {session.referrer || 'direct'}</p>
                  {session.utmSource && <p className="truncate">UTM: {session.utmSource}</p>}
                  <p className="truncate">Giriş: {resolvePageLabel(session.landingPage || '/', games)}</p>
                  <p className="truncate">
                    Çıkış: {resolvePageLabel(session.exitPage || session.landingPage || '/', games)}
                  </p>
                  <p>Son aktivite: {formatWhen(session.lastAt)}</p>
                  <p className="truncate font-mono text-[11px] text-warm-400">{session.id}</p>
                </div>
              </div>
              <div className="min-w-0">
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-warm-500">
                  Gezilen sayfalar {session.pages?.length ? `(${session.pages.length})` : ''}
                </p>
                {session.pages?.length ? (
                  <ol className="max-h-32 list-decimal space-y-0.5 overflow-y-auto pl-4 text-warm-700">
                    {session.pages.map((p) => (
                      <li key={p} className="truncate">
                        {resolvePageLabel(p, games)}
                        <span className="text-warm-400"> · {p}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-warm-500">Sayfa kaydı yok</p>
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </Fragment>
  );
}

export default function AnalyticsVisitorsSection({ sessions, games = [] }) {
  const [expandedId, setExpandedId] = useState(null);
  const [filter, setFilter] = useState('all');
  const [source, setSource] = useState('all');
  const [device, setDevice] = useState('all');
  const [query, setQuery] = useState('');

  const counts = useMemo(() => {
    const list = sessions || [];
    return {
      all: list.length,
      members: list.filter((s) => s.userId).length,
      engaged: list.filter((s) => !s.bounced && s.pageViews >= 2).length,
      bounce: list.filter((s) => s.bounced).length,
    };
  }, [sessions]);

  const filtered = useMemo(() => {
    let list = sessions || [];
    if (filter === 'members') list = list.filter((s) => s.userId);
    if (filter === 'bounce') list = list.filter((s) => s.bounced);
    if (filter === 'engaged') list = list.filter((s) => !s.bounced && s.pageViews >= 2);
    if (source !== 'all') list = list.filter((s) => s.source === source);
    if (device !== 'all') list = list.filter((s) => s.device === device);
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (q) {
      list = list.filter((s) =>
        [
          whoOf(s),
          s.id,
          s.referrer,
          s.utmSource,
          s.landingPage,
          s.exitPage,
          resolvePageLabel(s.landingPage || '/', games),
          ...(s.pages || []),
        ]
          .filter(Boolean)
          .some((v) => String(v).toLocaleLowerCase('tr-TR').includes(q))
      );
    }
    return list;
  }, [sessions, filter, source, device, query, games]);

  const pager = usePagination(filtered, { resetKey: `${filter}|${source}|${device}|${query}` });

  const summary = useMemo(() => {
    const list = sessions || [];
    return {
      total: list.length,
      members: counts.members,
      bounce: counts.bounce,
      fromSearch: list.filter((s) => s.source === 'search').length,
    };
  }, [sessions, counts]);

  const hasActiveFilters = filter !== 'all' || source !== 'all' || device !== 'all' || query !== '';
  const clear = () => {
    setFilter('all');
    setSource('all');
    setDevice('all');
    setQuery('');
  };

  const strip = [
    { label: 'Listelenen oturum', icon: Users, value: fmt(summary.total) },
    { label: 'Üye girişi', icon: UserCheck, value: fmt(summary.members) },
    { label: 'Bounce', icon: LogOut, value: fmt(summary.bounce), tone: summary.bounce ? 'red' : undefined },
    { label: 'Aramadan', icon: Search, value: fmt(summary.fromSearch), tone: summary.fromSearch ? 'green' : undefined },
  ];

  return (
    <div className="space-y-4">
      <StatStrip items={strip} />

      <div>
        <SectionTitle title="Kim girdi?" description="Oturum bazlı: nereden geldi, ne gezdi, ne kadar kaldı — ayrıntı için satıra tıkla" />
        <div className="space-y-2">
          <AdminToolbar
            search={
              <AdminSearchInput
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="E-posta, kaynak, sayfa veya oturum ara…"
              />
            }
            filters={
              <>
                <AdminTabs
                  tabs={[
                    { id: 'all', label: 'Tümü', count: counts.all },
                    { id: 'members', label: 'Üyeler', count: counts.members },
                    { id: 'engaged', label: 'Etkileşimli', count: counts.engaged },
                    { id: 'bounce', label: 'Bounce', count: counts.bounce },
                  ]}
                  value={filter}
                  onChange={setFilter}
                  className="[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                />
                <AdminFilterSelect value={source} onChange={(e) => setSource(e.target.value)} aria-label="Kaynak">
                  <option value="all">Tüm kaynaklar</option>
                  {Object.entries(SOURCE_LABELS).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </AdminFilterSelect>
                <AdminFilterSelect value={device} onChange={(e) => setDevice(e.target.value)} aria-label="Cihaz">
                  <option value="all">Tüm cihazlar</option>
                  {Object.entries(DEVICE_LABELS).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </AdminFilterSelect>
              </>
            }
            onClear={clear}
            hasActiveFilters={hasActiveFilters}
            resultCount={filtered.length}
          />

          <AdminTableWrap footer={<AdminPagination {...pager} />}>
            <table>
              <thead>
                <tr>
                  <th>Ziyaretçi</th>
                  <th className="hidden sm:table-cell">Kaynak</th>
                  <th className="hidden md:table-cell">Cihaz</th>
                  <th className="hidden lg:table-cell">Giriş sayfası</th>
                  <th className="!text-right">Sayfa</th>
                  <th className="!text-right">Süre</th>
                  <th className="w-8" aria-label="Detay" />
                </tr>
              </thead>
              <tbody>
                {pager.items.length ? (
                  pager.items.map((session) => (
                    <SessionRow
                      key={session.id}
                      session={session}
                      games={games}
                      expanded={expandedId === session.id}
                      onToggle={() => setExpandedId((id) => (id === session.id ? null : session.id))}
                    />
                  ))
                ) : (
                  <EmptyRow colSpan={COLS}>
                    {sessions?.length ? 'Bu filtrede oturum yok' : 'Henüz oturum kaydı yok'}
                  </EmptyRow>
                )}
              </tbody>
            </table>
          </AdminTableWrap>
        </div>
      </div>
    </div>
  );
}
