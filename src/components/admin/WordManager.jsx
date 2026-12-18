import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  BookOpenCheck,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { Button, Modal, useConfirm } from '../ui';
import { AdminCard, AdminEmpty, AdminFilterSelect, AdminSearchInput, AdminTableWrap, AdminToolbar } from './adminUi';
import { hasWordAdminToken, wordAdmin, wordAdminLogin } from '../../lib/wordAdmin';
import { CATEGORY_LABELS, categoryLabel } from '../../../supabase/functions/_shared/wordRules.js';
import { ALPHABET } from '../../lib/isimSehirHayvan';

const VIEWS = [
  { id: 'dictionary', label: 'Sözlük' },
  { id: 'pending', label: 'Onay bekleyen' },
  { id: 'approved', label: 'Onaylanan' },
  { id: 'rejected', label: 'Reddedilen' },
];

const AI_FILTERS = [
  { value: '', label: 'Tüm AI sonuçları' },
  { value: 'valid', label: 'AI: geçerli' },
  { value: 'uncertain', label: 'AI: emin değil' },
  { value: 'invalid', label: 'AI: geçersiz' },
  { value: 'queued', label: 'AI kuyruğunda' },
];

const AI_BADGE = {
  valid: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  invalid: 'bg-rose-50 text-rose-700 ring-rose-200',
  uncertain: 'bg-amber-50 text-amber-800 ring-amber-200',
};
const AI_TEXT = { valid: 'Geçerli', invalid: 'Geçersiz', uncertain: 'Emin değil' };

const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABELS);
const LETTERS = ALPHABET.filter((l) => l !== 'Ğ');

function Chip({ children, tone = 'warm' }) {
  const tones = {
    warm: 'bg-cream-100 text-warm-700 ring-warm-200',
    orange: 'bg-orange-50 text-orange-700 ring-orange-200',
    green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    red: 'bg-rose-50 text-rose-700 ring-rose-200',
    amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${tones[tone]}`}>{children}</span>;
}

/** Sunucuda şifre doğrulaması: admin girişi tarayıcıda yapıldığı için sözlüğe yazmak ayrı token ister. */
function WordAdminGate({ onReady }) {
  const [username, setUsername] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('adminData') || sessionStorage.getItem('adminData') || '{}').username || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await wordAdminLogin(username.trim(), password);
      onReady();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminCard className="mx-auto max-w-md">
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-600">
            <KeyRound size={18} />
          </span>
          <div>
            <h3 className="font-bold text-charcoal-900">Kelime yönetimi için şifreni doğrula</h3>
            <p className="mt-0.5 text-sm text-warm-500">Sözlük yalnız sunucuda doğrulanan yöneticiler tarafından değiştirilebilir. Oturum 12 saat sürer.</p>
          </div>
        </div>
        <input
          className="w-full rounded-xl border border-warm-200 bg-cream-50 px-3 py-2.5 text-sm focus:border-orange-400 focus:bg-white focus:outline-none"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Kullanıcı adı"
          autoComplete="username"
          required
        />
        <div className="relative">
          <input
            className="w-full rounded-xl border border-warm-200 bg-cream-50 px-3 py-2.5 pr-10 text-sm focus:border-orange-400 focus:bg-white focus:outline-none"
            type={show ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Şifre"
            autoComplete="current-password"
            required
          />
          <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-warm-400" aria-label={show ? 'Şifreyi gizle' : 'Şifreyi göster'}>
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <Button type="submit" variant="primary" fullWidth loading={busy} disabled={busy || !password}>
          Doğrula
        </Button>
      </form>
    </AdminCard>
  );
}

function AddWordsModal({ open, onClose, onDone, defaultCategory }) {
  const [category, setCategory] = useState(defaultCategory || 'isim');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const words = text.split(/[\n,;]+/).map((w) => w.trim()).filter(Boolean);

  const save = async () => {
    setBusy(true);
    try {
      const res = await wordAdmin('add_words', { category, words });
      toast.success(`${res.added} kelime eklendi${res.skipped ? `, ${res.skipped} zaten vardı` : ''}`);
      setText('');
      onDone();
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Kelime ekle"
      description="Tek kelime ya da toplu liste: her satıra (veya virgülle ayırarak) bir kelime. Aynı kategoride zaten olanlar atlanır."
      icon={Plus}
      size="lg"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Vazgeç
          </Button>
          <Button variant="primary" onClick={save} loading={busy} disabled={busy || !words.length}>
            {words.length ? `${words.length} kelime ekle` : 'Ekle'}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-full rounded-xl border border-warm-200 bg-cream-50 px-3 py-2.5 text-sm font-semibold focus:border-orange-400 focus:outline-none"
          aria-label="Kategori"
        >
          {CATEGORY_OPTIONS.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={10}
          placeholder={'Eşek\nEkidna\nEmu'}
          className="w-full rounded-xl border border-warm-200 bg-cream-50 px-3 py-2.5 font-mono text-sm focus:border-orange-400 focus:bg-white focus:outline-none"
        />
      </div>
    </Modal>
  );
}

function WordManager() {
  const confirm = useConfirm();
  const [ready, setReady] = useState(hasWordAdminToken);
  const [view, setView] = useState('dictionary');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [letter, setLetter] = useState('');
  const [active, setActive] = useState('');
  const [ai, setAi] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState({ rows: [], count: 0, pageSize: 50 });
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);

  // Arama yazarken her harfte istek atılmasın
  useEffect(() => {
    const t = setTimeout(() => setQuery(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  const fail = useCallback((err) => {
    if (err.auth) setReady(false);
    toast.error(err.message);
  }, []);

  const loadStats = useCallback(() => wordAdmin('stats').then(setStats).catch(fail), [fail]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const filters = { q: query, category, letter, page };
      const res =
        view === 'dictionary'
          ? await wordAdmin('list_words', { ...filters, active: active === '' ? undefined : active === 'on' })
          : await wordAdmin('list_suggestions', { ...filters, status: view, ai });
      setData(res);
      setSelected(new Set());
    } catch (err) {
      fail(err);
    } finally {
      setLoading(false);
    }
  }, [view, query, category, letter, active, ai, page, fail]);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);
  useEffect(() => {
    if (ready) loadStats();
  }, [ready, loadStats]);

  const refresh = () => {
    load();
    loadStats();
  };

  const run = async (label, action, payload, message) => {
    setBusy(label);
    try {
      const res = await wordAdmin(action, payload);
      toast.success(typeof message === 'function' ? message(res) : message);
      refresh();
    } catch (err) {
      fail(err);
    } finally {
      setBusy('');
    }
  };

  const ids = [...selected];
  const resetFilters = (next) => {
    setView(next);
    setPage(0);
    setAi('');
  };

  const removeWords = async (list) => {
    const ok = await confirm({
      type: 'danger',
      title: `${list.length} kelimeyi sil`,
      description: 'Silinen kelime sözlükten tamamen kalkar. Geri alınabilir bir yol için "Pasifleştir" kullanın.',
      confirmText: 'Sil',
      cancelText: 'Vazgeç',
    });
    if (ok) run('delete', 'delete_words', { ids: list }, `${list.length} kelime silindi`);
  };

  const saveEdit = async () => {
    setBusy('edit');
    try {
      await wordAdmin('update_word', { id: editing.id, word: editing.word, category: editing.category });
      toast.success('Kelime güncellendi');
      setEditing(null);
      refresh();
    } catch (err) {
      fail(err);
    } finally {
      setBusy('');
    }
  };

  const pages = Math.max(1, Math.ceil((data.count || 0) / (data.pageSize || 50)));
  const suggestions = stats?.suggestions || {};
  const counts = useMemo(() => ({ pending: suggestions.pending, approved: suggestions.approved, rejected: suggestions.rejected }), [suggestions.pending, suggestions.approved, suggestions.rejected]);

  if (!ready) return <WordAdminGate onReady={() => setReady(true)} />;

  const allChecked = data.rows.length > 0 && data.rows.every((r) => selected.has(r.id));
  const toggleAll = () => setSelected(allChecked ? new Set() : new Set(data.rows.map((r) => r.id)));
  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-5">
      {/* Sayaçlar */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Sözlükteki kelime', value: stats?.active, sub: stats ? `${stats.total} kayıt, ${stats.total - stats.active} pasif` : '' },
          { label: 'Onay bekleyen', value: suggestions.pending, sub: suggestions.queued ? `${suggestions.queued} tanesi AI kuyruğunda` : 'AI kuyruğu boş' },
          { label: 'Onaylanan öneri', value: suggestions.approved, sub: 'Sözlüğe eklendi' },
          {
            label: 'Bugün AI isteği',
            value: stats?.ai?.requests ?? 0,
            sub: !stats ? '' : !stats.aiConfigured ? 'GEMINI_API_KEY tanımlı değil' : `sınır ${stats.dailyLimit} · ${stats.models?.[0] || ''}`,
          },
        ].map((card) => (
          <AdminCard key={card.label} className="!p-4">
            <div className="text-xs font-bold uppercase tracking-wide text-warm-500">{card.label}</div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-charcoal-900">{card.value ?? '—'}</div>
            <div className="mt-0.5 truncate text-xs text-warm-500">{card.sub}</div>
          </AdminCard>
        ))}
      </div>

      {stats?.ai?.cooldown_until && new Date(stats.ai.cooldown_until) > new Date() ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Gemini kotası doldu ya da hata verdi; {new Date(stats.ai.cooldown_until).toLocaleTimeString('tr-TR')} saatine kadar AI kullanılmıyor. Oyun sözlük ve cache ile sürüyor. Son hata: {stats.ai.last_error}
        </div>
      ) : null}

      {stats?.byCategory?.length ? (
        <AdminCard className="!p-4">
          <div className="flex flex-wrap gap-2">
            {stats.byCategory.map((c) => (
              <button
                key={c.category}
                type="button"
                onClick={() => {
                  setCategory(category === c.category ? '' : c.category);
                  setPage(0);
                }}
                className={`rounded-full px-3 py-1 text-xs font-bold ring-1 transition-colors ${
                  category === c.category ? 'bg-orange-500 text-white ring-orange-500' : 'bg-cream-50 text-warm-700 ring-warm-200 hover:bg-cream-100'
                }`}
              >
                {categoryLabel(c.category)} <span className="tabular-nums opacity-70">{c.count}</span>
              </button>
            ))}
          </div>
        </AdminCard>
      ) : null}

      {/* Görünümler */}
      <div className="flex flex-wrap gap-1.5" role="tablist">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            aria-selected={view === v.id}
            onClick={() => resetFilters(v.id)}
            className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
              view === v.id ? 'bg-charcoal-900 text-white' : 'bg-white text-warm-700 ring-1 ring-warm-200 hover:bg-cream-50'
            }`}
          >
            {v.label}
            {counts[v.id] ? <span className="ml-1.5 tabular-nums opacity-70">{counts[v.id]}</span> : null}
          </button>
        ))}
      </div>

      <AdminToolbar
        search={<AdminSearchInput value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Kelime ara (Türkçe karakter şart değil)" />}
        filters={
          <>
            <AdminFilterSelect value={category} onChange={(e) => { setCategory(e.target.value); setPage(0); }} aria-label="Kategori">
              <option value="">Tüm kategoriler</option>
              {CATEGORY_OPTIONS.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </AdminFilterSelect>
            <AdminFilterSelect value={letter} onChange={(e) => { setLetter(e.target.value); setPage(0); }} aria-label="Harf" className="!min-w-[7rem]">
              <option value="">Tüm harfler</option>
              {LETTERS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </AdminFilterSelect>
            {view === 'dictionary' ? (
              <AdminFilterSelect value={active} onChange={(e) => { setActive(e.target.value); setPage(0); }} aria-label="Durum" className="!min-w-[8rem]">
                <option value="">Aktif + pasif</option>
                <option value="on">Aktif</option>
                <option value="off">Pasif</option>
              </AdminFilterSelect>
            ) : (
              <AdminFilterSelect value={ai} onChange={(e) => { setAi(e.target.value); setPage(0); }} aria-label="AI sonucu">
                {AI_FILTERS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </AdminFilterSelect>
            )}
          </>
        }
        actions={
          <>
            {view === 'pending' ? (
              <Button
                variant="secondary"
                iconLeft={Bot}
                loading={busy === 'ai'}
                disabled={Boolean(busy) || !stats?.aiConfigured}
                onClick={() => run('ai', 'run_ai', {}, (r) => (r.checked ? `${r.checked} kelime AI ile kontrol edildi` : 'AI kuyruğu boş'))}
              >
                Kuyruğu AI ile kontrol et
              </Button>
            ) : null}
            <Button variant="primary" iconLeft={Plus} onClick={() => setAdding(true)}>
              Kelime ekle
            </Button>
          </>
        }
      />

      {/* Toplu işlem */}
      {ids.length ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-2.5 text-sm">
          <strong className="mr-1 text-orange-800">{ids.length} seçili</strong>
          {view === 'dictionary' ? (
            <>
              <Button size="sm" variant="secondary" iconLeft={Eye} disabled={Boolean(busy)} onClick={() => run('on', 'set_active', { ids, active: true }, 'Aktifleştirildi')}>
                Aktifleştir
              </Button>
              <Button size="sm" variant="secondary" iconLeft={EyeOff} disabled={Boolean(busy)} onClick={() => run('off', 'set_active', { ids, active: false }, 'Pasifleştirildi')}>
                Pasifleştir
              </Button>
              <Button size="sm" variant="ghost" iconLeft={Trash2} disabled={Boolean(busy)} onClick={() => removeWords(ids)}>
                Sil
              </Button>
            </>
          ) : (
            <>
              {view !== 'approved' ? (
                <Button size="sm" variant="primary" iconLeft={Check} loading={busy === 'approve'} disabled={Boolean(busy)} onClick={() => run('approve', 'review', { ids, decision: 'approve' }, (r) => `${r.updated} onaylandı, ${r.added} sözlüğe eklendi`)}>
                  Onayla
                </Button>
              ) : null}
              {view !== 'rejected' ? (
                <Button size="sm" variant="secondary" iconLeft={X} disabled={Boolean(busy)} onClick={() => run('reject', 'review', { ids, decision: 'reject' }, `${ids.length} kelime reddedildi`)}>
                  Reddet
                </Button>
              ) : null}
              {view !== 'pending' ? (
                <Button size="sm" variant="ghost" iconLeft={RotateCcw} disabled={Boolean(busy)} onClick={() => run('undo', 'review', { ids, decision: 'pending' }, 'Onay bekleyenlere alındı')}>
                  Bekleyene al
                </Button>
              ) : (
                <Button size="sm" variant="ghost" iconLeft={Bot} disabled={Boolean(busy) || !stats?.aiConfigured} onClick={() => run('ai', 'run_ai', { ids }, (r) => `${r.checked} kelime AI ile yeniden kontrol edildi`)}>
                  AI ile yeniden kontrol
                </Button>
              )}
            </>
          )}
        </div>
      ) : null}

      {loading && !data.rows.length ? (
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin text-orange-500" size={30} />
        </div>
      ) : !data.rows.length ? (
        <AdminEmpty
          icon={BookOpenCheck}
          title={view === 'dictionary' ? 'Bu filtrede kelime yok' : 'Bu listede öneri yok'}
          description={view === 'pending' ? 'Oyuncuların sözlükte olmayan cevapları burada birikir.' : 'Filtreleri değiştirip tekrar deneyin.'}
        />
      ) : (
        <AdminTableWrap>
          <table className={`w-full min-w-[720px] text-left text-sm ${loading ? 'opacity-60' : ''}`}>
            <thead className="border-b border-warm-100 bg-cream-50 text-xs font-bold uppercase tracking-wide text-warm-500">
              <tr>
                <th className="w-10 px-4 py-3">
                  <input type="checkbox" checked={allChecked} onChange={toggleAll} aria-label="Tümünü seç" className="accent-orange-500" />
                </th>
                <th className="px-4 py-3">Kelime</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Harf</th>
                {view === 'dictionary' ? (
                  <>
                    <th className="px-4 py-3">Kaynak</th>
                    <th className="px-4 py-3">Durum</th>
                  </>
                ) : (
                  <>
                    <th className="px-4 py-3">AI sonucu</th>
                    <th className="px-4 py-3">Görülme</th>
                  </>
                )}
                <th className="px-4 py-3 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-warm-100">
              {data.rows.map((row) => (
                <tr key={row.id} className={`hover:bg-cream-50/80 ${selected.has(row.id) ? 'bg-orange-50/40' : ''}`}>
                  <td className="px-4 py-2.5">
                    <input type="checkbox" checked={selected.has(row.id)} onChange={() => toggle(row.id)} aria-label={`${row.word} seç`} className="accent-orange-500" />
                  </td>
                  <td className="px-4 py-2.5">
                    {editing?.id === row.id ? (
                      <input
                        autoFocus
                        value={editing.word}
                        onChange={(e) => setEditing({ ...editing, word: e.target.value })}
                        onKeyDown={(e) => e.key === 'Enter' && saveEdit()}
                        className="w-full rounded-lg border border-orange-300 px-2 py-1 text-sm focus:outline-none"
                      />
                    ) : (
                      <div>
                        <span className="font-semibold text-charcoal-900">{row.word}</span>
                        {row.answer && row.answer !== row.word ? <span className="ml-2 text-xs text-warm-400">yazılan: {row.answer}</span> : null}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-warm-700">
                    {editing?.id === row.id ? (
                      <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className="rounded-lg border border-orange-300 px-2 py-1 text-sm">
                        {CATEGORY_OPTIONS.map(([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      categoryLabel(row.category)
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-bold text-warm-700">{row.starting_letter}</td>
                  {view === 'dictionary' ? (
                    <>
                      <td className="px-4 py-2.5 text-warm-500">{{ seed: 'Başlangıç', admin: 'Yönetici', ai: 'AI + onay', import: 'İçe aktarım' }[row.source] || row.source}</td>
                      <td className="px-4 py-2.5">{row.is_active ? <Chip tone="green">Aktif</Chip> : <Chip>Pasif</Chip>}</td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-2.5">
                        {row.ai_verdict ? (
                          <div className="space-y-0.5">
                            <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-bold ring-1 ${AI_BADGE[row.ai_verdict]}`}>
                              {AI_TEXT[row.ai_verdict]} · %{Math.round((row.ai_confidence || 0) * 100)}
                            </span>
                            {row.ai_reason ? <div className="max-w-xs truncate text-xs text-warm-500" title={row.ai_reason}>{row.ai_reason}</div> : null}
                          </div>
                        ) : (
                          <Chip tone="amber">Kuyrukta</Chip>
                        )}
                        {row.decided_by === 'ai' && row.validation_status === 'rejected' ? <div className="mt-0.5 text-[11px] text-warm-400">AI otomatik reddetti</div> : null}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-warm-600">{row.times_seen}</td>
                    </>
                  )}
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex gap-1">
                      {view === 'dictionary' ? (
                        editing?.id === row.id ? (
                          <>
                            <button type="button" onClick={saveEdit} disabled={busy === 'edit'} className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50" title="Kaydet">
                              <Check size={16} />
                            </button>
                            <button type="button" onClick={() => setEditing(null)} className="rounded-lg p-1.5 text-warm-500 hover:bg-warm-100" title="Vazgeç">
                              <X size={16} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button type="button" onClick={() => setEditing({ id: row.id, word: row.word, category: row.category })} className="rounded-lg p-1.5 text-warm-500 hover:bg-warm-100 hover:text-orange-600" title="Düzenle">
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => run('toggle', 'set_active', { ids: [row.id], active: !row.is_active }, row.is_active ? 'Pasifleştirildi' : 'Aktifleştirildi')}
                              className="rounded-lg p-1.5 text-warm-500 hover:bg-warm-100"
                              title={row.is_active ? 'Pasifleştir' : 'Aktifleştir'}
                            >
                              {row.is_active ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                            <button type="button" onClick={() => removeWords([row.id])} className="rounded-lg p-1.5 text-warm-500 hover:bg-rose-50 hover:text-rose-600" title="Sil">
                              <Trash2 size={15} />
                            </button>
                          </>
                        )
                      ) : (
                        <>
                          {view !== 'approved' ? (
                            <button type="button" onClick={() => run('approve', 'review', { ids: [row.id], decision: 'approve' }, `${row.word} sözlüğe eklendi`)} className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50" title="Onayla, sözlüğe ekle">
                              <Check size={16} />
                            </button>
                          ) : null}
                          {view !== 'rejected' ? (
                            <button type="button" onClick={() => run('reject', 'review', { ids: [row.id], decision: 'reject' }, `${row.word} reddedildi`)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50" title="Reddet">
                              <X size={16} />
                            </button>
                          ) : null}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminTableWrap>
      )}

      {data.count > (data.pageSize || 50) ? (
        <div className="flex items-center justify-between text-sm text-warm-600">
          <span>
            {data.count} kayıt · sayfa {page + 1}/{pages}
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" iconLeft={ChevronLeft} disabled={page === 0 || loading} onClick={() => setPage(page - 1)}>
              Önceki
            </Button>
            <Button size="sm" variant="secondary" iconRight={ChevronRight} disabled={page + 1 >= pages || loading} onClick={() => setPage(page + 1)}>
              Sonraki
            </Button>
          </div>
        </div>
      ) : null}

      <AddWordsModal open={adding} onClose={() => setAdding(false)} onDone={refresh} defaultCategory={category || 'isim'} />
    </div>
  );
}

export default WordManager;
