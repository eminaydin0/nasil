/**
 * Ham analitik olaylarından "ziyaret" üretir. Admin → Analitik'teki bütün ziyaret, sayfa, gün ve kaynak
 * sayıları buradan çıkar; böylece sekmeler birbiriyle çelişmez.
 *
 * Kurallar:
 *  - Sayfa adresi sorgusuz sayılır (?oda=, ?utm_source=, fbclid aynı sayfayı bölmez).
 *  - Art arda aynı sayfa tek görüntülemedir (yenileme, oda kodunun adrese eklenmesi).
 *  - Admin paneli ve doğrulama dosyaları (.html, .txt…) ziyaret değildir.
 *  - Bir sayfada en çok 30 dakika sayılır; açık unutulan sekme süreyi şişirmez.
 */

export const LIVE_MS = 5 * 60 * 1000;
export const MAX_STEP_SEC = 30 * 60;
const DAY_MS = 24 * 60 * 60 * 1000;
const TZ = 'Europe/Istanbul';

export function cleanPath(page) {
  let path = String(page || '/').split(/[?#]/)[0] || '/';
  try {
    path = decodeURIComponent(path);
  } catch {
    /* bozuk adres olduğu gibi kalsın */
  }
  return path.length > 1 ? path.replace(/\/+$/, '') || '/' : path;
}

export const isSitePage = (path) => !path.startsWith('/admin') && !/\.[a-z0-9]{2,5}$/i.test(path);

const ENGINES = { google: 'Google', bing: 'Bing', yandex: 'Yandex', duckduckgo: 'DuckDuckGo', yahoo: 'Yahoo', baidu: 'Baidu' };
const APPS = {
  whatsapp: 'WhatsApp', instagram: 'Instagram', ig: 'Instagram', facebook: 'Facebook', fb: 'Facebook',
  tiktok: 'TikTok', youtube: 'YouTube', twitter: 'X (Twitter)', x: 'X (Twitter)', 't.co': 'X (Twitter)', 'x.com': 'X (Twitter)',
  reddit: 'Reddit', pinterest: 'Pinterest', linkedin: 'LinkedIn', telegram: 'Telegram',
};

/** "Nereden geldi" için tek okunur ad: utm > yönlendiren site > doğrudan. */
export function sourceName({ source, host, utmSource, utmMedium }) {
  const utm = String(utmSource || '').toLowerCase();
  if (utm) {
    const name = APPS[utm] || ENGINES[utm] || (utm === 'link' ? 'Paylaşılan link' : utmSource);
    return utmMedium === 'davet' ? `${name} (oyun daveti)` : name;
  }
  if (source === 'direct' || (!host && !source)) return 'Doğrudan';
  if (!host) return { search: 'Arama motoru', social: 'Sosyal medya', referral: 'Başka site' }[source] || 'Doğrudan';
  const h = host.toLowerCase();
  const engine = Object.keys(ENGINES).find((k) => h.includes(k));
  if (engine) return ENGINES[engine];
  const app = Object.keys(APPS).find((k) => (k.length > 3 && !k.includes('.') ? h.includes(k) : h === k));
  return app ? APPS[app] : h;
}

const seconds = (from, to) => Math.max(0, Math.round((to - from) / 1000));

/** events: { id, session_id, event_type, created_at, page, landing_page, source, … } */
export function buildVisits(events) {
  const groups = new Map();
  for (const e of events) {
    if (!e.session_id) continue;
    if (!groups.has(e.session_id)) groups.set(e.session_id, []);
    groups.get(e.session_id).push(e);
  }

  const visits = [];
  for (const [id, raw] of groups) {
    const list = raw.map((e) => ({ ...e, at: Date.parse(e.created_at) })).sort((a, b) => a.at - b.at);
    const first = (key) => list.find((e) => e[key])?.[key] || null;
    const count = (type) => list.filter((e) => e.event_type === type).length;

    const steps = [];
    const addStep = (path, at) => {
      if (steps.at(-1)?.path !== path) steps.push({ path, at });
    };
    // Çerez onayından önce açılan ilk sayfanın page_view kaydı yoktur; giriş sayfası session_start'tan alınır.
    const start = list.find((e) => e.event_type === 'session_start' && e.landing_page);
    const firstView = list.find((e) => e.event_type === 'page_view');
    if (start && (!firstView || cleanPath(firstView.page) !== cleanPath(start.landing_page))) {
      addStep(cleanPath(start.landing_page), Math.min(start.at, firstView?.at ?? start.at));
    }
    for (const e of list) if (e.event_type === 'page_view') addStep(cleanPath(e.page), e.at);

    const lastAt = list.at(-1).at;
    const timed = steps
      .map((s, i) => ({ ...s, sec: Math.min(seconds(s.at, steps[i + 1]?.at ?? lastAt), MAX_STEP_SEC) }))
      .filter((s) => isSitePage(s.path));
    if (!timed.length) continue;

    const visit = {
      id,
      startedAt: timed[0].at,
      lastAt,
      left: list.at(-1).event_type === 'session_duration' && list.at(-1).final === 'true',
      steps: timed,
      pageViews: timed.length,
      duration: timed.reduce((sum, s) => sum + s.sec, 0),
      landingPage: timed[0].path,
      exitPage: timed.at(-1).path,
      bounced: timed.length === 1,
      searches: count('search'),
      comments: count('comment_submit'),
      shares: count('share_click'),
      device: first('device_type'),
      source: first('source') || 'direct',
      userId: first('user_id'),
      userEmail: first('user_email'),
    };
    visit.from = sourceName({
      source: visit.source,
      host: first('referrer_host'),
      utmSource: first('utm_source'),
      utmMedium: first('utm_medium'),
    });
    visits.push(visit);
  }
  return visits.sort((a, b) => b.startedAt - a.startedAt);
}

/** Sekme kapanınca son kayıt `final` gelir; gelmediyse 5 dakika ses çıkmayınca çıkmış sayılır. */
export const isLive = (visit, now = Date.now()) => !visit.left && now - visit.lastAt < LIVE_MS;

export function median(values) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

export const percent = (part, total) => (total ? Math.round((part / total) * 100) : 0);

/** Sayfa başına: kaç kez açıldı, kaç ziyarette görüldü, kaçı buradan girdi / çıktı, tipik kalma süresi. */
export function pageStats(visits, now = Date.now()) {
  const map = new Map();
  const row = (path) => {
    if (!map.has(path)) map.set(path, { path, views: 0, visits: 0, entries: 0, exits: 0, times: [] });
    return map.get(path);
  };
  for (const v of visits) {
    for (const s of v.steps) {
      const r = row(s.path);
      r.views += 1;
      r.times.push(s.sec);
    }
    for (const path of new Set(v.steps.map((s) => s.path))) row(path).visits += 1;
    row(v.landingPage).entries += 1;
    if (!isLive(v, now)) row(v.exitPage).exits += 1;
  }
  return [...map.values()]
    .map(({ times, ...r }) => ({ ...r, time: median(times) }))
    .sort((a, b) => b.visits - a.visits || b.views - a.views);
}

function countBy(visits, key) {
  const map = {};
  for (const v of visits) map[v[key]] = (map[v[key]] || 0) + 1;
  return map;
}

export function summarize(visits, now = Date.now()) {
  const total = visits.length;
  const views = visits.reduce((a, v) => a + v.pageViews, 0);
  const sum = (key) => visits.reduce((a, v) => a + v[key], 0);
  const devices = countBy(visits.filter((v) => v.device), 'device');
  const deviceTotal = Object.values(devices).reduce((a, b) => a + b, 0);
  const sources = countBy(visits, 'source');
  return {
    uniqueSessions: total,
    totalPageViews: views,
    totalSearches: sum('searches'),
    totalComments: sum('comments'),
    totalShares: sum('shares'),
    avgTimeOnSite: median(visits.map((v) => v.duration)),
    bounceRate: percent(visits.filter((v) => v.bounced).length, total),
    avgPagePerSession: total ? (views / total).toFixed(1) : 0,
    liveVisitors: visits.filter((v) => isLive(v, now)).length,
    deviceStats: Object.fromEntries(['desktop', 'mobile', 'tablet'].map((k) => [k, percent(devices[k] || 0, deviceTotal)])),
    trafficSources: Object.fromEntries(
      ['direct', 'search', 'social', 'referral'].map((k) => [k, percent(sources[k] || 0, total)])
    ),
  };
}

export function referrerStats(visits) {
  const map = new Map();
  for (const v of visits) {
    const key = `${v.from}|${v.source}`;
    if (!map.has(key)) map.set(key, { host: v.from, source: v.source, sessions: 0 });
    map.get(key).sessions += 1;
  }
  return [...map.values()].sort((a, b) => b.sessions - a.sessions);
}

const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const hourFormat = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' });
export const dayKey = (at) => dayFormat.format(at);

/** Bir ziyaret başladığı güne yazılır. */
export function dailyStats(visits) {
  const days = new Map();
  for (const v of visits) {
    const key = dayKey(v.startedAt);
    if (!days.has(key)) days.set(key, []);
    days.get(key).push(v);
  }
  return [...days]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => {
      const s = summarize(list);
      return {
        date,
        pageViews: s.totalPageViews,
        sessions: s.uniqueSessions,
        comments: s.totalComments,
        searches: s.totalSearches,
        shares: s.totalShares,
        bounceRate: s.bounceRate,
        avgDuration: s.avgTimeOnSite,
      };
    });
}

export function hourlyStats(visits) {
  const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, pageViews: 0, ids: new Set() }));
  for (const v of visits) {
    for (const s of v.steps) {
      const h = hours[Number(hourFormat.format(s.at))];
      h.pageViews += 1;
      h.ids.add(v.id);
    }
  }
  return hours.map(({ hour, pageViews, ids }) => ({ hour, pageViews, sessions: ids.size }));
}

/** Trend çizgisi: kısa dönemde saat, uzun dönemde gün. */
export function trendPoints(visits, byHour) {
  if (!byHour) return dailyStats(visits).map((d) => ({ date: d.date, views: d.pageViews }));
  const buckets = new Map();
  for (const v of visits) {
    for (const s of v.steps) {
      const at = Math.floor(s.at / 3600000) * 3600000;
      buckets.set(at, (buckets.get(at) || 0) + 1);
    }
  }
  return [...buckets].sort(([a], [b]) => a - b).map(([at, views]) => ({ date: new Date(at).toISOString(), views }));
}

const SHIFT_DAYS = { today: 1, '24hours': 1, '7days': 7, '30days': 30 };

/** Verinin çekileceği en eski an: önceki dönem karşılaştırması ve "dün" de içinde. null = hepsi. */
export function loadStart(timeRange, start, now = Date.now()) {
  const shift = SHIFT_DAYS[timeRange];
  if (!shift) return null;
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  return Math.min(start - shift * DAY_MS, midnight - DAY_MS);
}

const change = (cur, prev) => (prev ? Math.round(((cur - prev) / prev) * 100) : null);

/** Panelin ziyaretten türeyen bütün alanları. */
export function buildReport(events, { timeRange, start, now = Date.now() }) {
  const all = buildVisits(events);
  const between = (from, to) => all.filter((v) => v.startedAt >= from && v.startedAt < to);
  const visits = between(start, Infinity);
  const shift = SHIFT_DAYS[timeRange];
  const summary = summarize(visits, now);
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  const today = summarize(between(midnight, Infinity), now);
  const yesterday = summarize(between(midnight - DAY_MS, midnight), now);

  let comparison = { pageViews: null, sessions: null };
  if (shift) {
    const prev = summarize(between(start - shift * DAY_MS, now - shift * DAY_MS).filter((v) => v.startedAt < start), now);
    comparison = {
      pageViews: change(summary.totalPageViews, prev.totalPageViews),
      sessions: change(summary.uniqueSessions, prev.uniqueSessions),
    };
  }

  return {
    ...summary,
    liveVisitors: all.filter((v) => isLive(v, now)).length,
    sessions: visits,
    pageViewStats: pageStats(visits, now),
    referrerStats: referrerStats(visits),
    dailyStats: dailyStats(visits),
    hourlyStats: hourlyStats(visits),
    chartData: trendPoints(visits, shift === 1),
    comparison,
    todayStats: {
      todaySessions: today.uniqueSessions,
      yesterdaySessions: yesterday.uniqueSessions,
      todayViews: today.totalPageViews,
      yesterdayViews: yesterday.totalPageViews,
    },
  };
}
