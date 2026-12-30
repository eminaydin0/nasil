import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, buildVisits, cleanPath, isLive, loadStart, pageStats, sourceName } from '../src/lib/visits.js';

const T0 = Date.parse('2026-12-20T12:00:00Z');
let id = 0;
const ev = (session_id, sec, event_type, extra = {}) => ({
  id: ++id, session_id, event_type, created_at: new Date(T0 + sec * 1000).toISOString(), ...extra,
});
const view = (s, sec, page) => ev(s, sec, 'page_view', { page });

test('adres: sorgu ve sondaki eğik çizgi sayfayı bölmez', () => {
  assert.equal(cleanPath('/araclar/tombala/?oda=AB1&utm_source=link'), '/araclar/tombala');
  assert.equal(cleanPath('/?fbclid=1'), '/');
  assert.equal(cleanPath('/kategori/ka%C4%9F%C4%B1t'), '/kategori/kağıt');
  assert.equal(cleanPath('/bozuk%E0'), '/bozuk%E0');
});

test('ziyaret: sayfalar sırayla, süreler sayfa başına', () => {
  const [v] = buildVisits([view('a', 0, '/'), view('a', 30, '/oyun/pisti'), view('a', 31, '/oyun/pisti?oda=X'), view('a', 90, '/'),
    ev('a', 100, 'session_duration', { final: 'true' })]);
  assert.deepEqual(v.steps.map((s) => [s.path, s.sec]), [['/', 30], ['/oyun/pisti', 60], ['/', 10]]);
  assert.equal(v.duration, 100);
  assert.equal(v.exitPage, '/');
  assert.equal(isLive(v, T0 + 101_000), false);
});

test('canlı: kapanış kaydından sonra yeni olay gelirse yine sitede', () => {
  const [v] = buildVisits([view('a', 0, '/'), ev('a', 10, 'session_duration', { final: 'true' }), view('a', 12, '/oyunlar')]);
  assert.equal(isLive(v, T0 + 60_000), true);
  assert.equal(isLive(v, T0 + 600_000), false);
});

test('açık unutulan sekme en çok 30 dakika sayılır', () => {
  const [v] = buildVisits([view('a', 0, '/'), ev('a', 34000, 'session_duration')]);
  assert.equal(v.duration, 1800);
});

test('admin ve doğrulama dosyaları ziyaret değil; onaydan önceki ilk sayfa sayılır', () => {
  const visits = buildVisits([
    ev('admin', 0, 'session_start', { landing_page: '/admin-panel/analytics' }),
    view('bot', 0, '/yandex_0e.html'),
    ev('yeni', 0, 'session_start', { landing_page: '/oyunlar?x=1' }), view('yeni', 20, '/oyun/pisti'),
  ]);
  assert.deepEqual(visits.map((v) => v.id), ['yeni']);
  assert.deepEqual(visits[0].steps.map((s) => s.path), ['/oyunlar', '/oyun/pisti']);
});

test('sayfa sayıları: ziyaret, açılma, giriş, çıkış', () => {
  const visits = buildVisits([view('a', 0, '/'), view('a', 10, '/oyunlar'), view('a', 20, '/'), view('b', 0, '/')]);
  const [home, games] = pageStats(visits, T0 + 86400_000);
  assert.deepEqual([home.path, home.visits, home.views, home.entries, home.exits], ['/', 2, 3, 2, 2]);
  assert.deepEqual([games.visits, games.entries, games.exits], [1, 0, 0]);
});

test('kaynak adları', () => {
  assert.equal(sourceName({ source: 'search', host: 'google.com.tr' }), 'Google');
  assert.equal(sourceName({ source: 'referral', utmSource: 'whatsapp', utmMedium: 'davet' }), 'WhatsApp (oyun daveti)');
  assert.equal(sourceName({ source: 'direct', host: 'kuraline.com' }), 'Doğrudan');
  assert.equal(sourceName({ source: 'referral', host: 'netflix.com' }), 'netflix.com');
  assert.equal(sourceName({ source: 'social', host: 't.co' }), 'X (Twitter)');
});

test('rapor: önceki dönem listeye karışmaz, yalnız karşılaştırmada kullanılır', () => {
  const now = T0 + 3600_000;
  const start = now - 7 * 86400_000;
  const events = [view('yeni1', 0, '/'), view('yeni2', 0, '/'), view('eski', -8 * 86400, '/')];
  const r = buildReport(events, { timeRange: '7days', start, now });
  assert.equal(r.uniqueSessions, 2);
  assert.equal(r.comparison.sessions, 100);
  assert.equal(r.dailyStats.length, 1);
  assert.ok(loadStart('7days', start, now) <= start - 7 * 86400_000);
  assert.equal(loadStart('all', 0, now), null);
});
