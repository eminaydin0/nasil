import { useState } from 'react';
import { Sparkles, Loader2, Link2, ChevronDown, AlertTriangle, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { generateAiContent } from '../../lib/ai';
import { NEWS_CATEGORIES } from '../../utils/newsContent';

/**
 * "Kaynaktan taslak" — admin bir kaynak linki ya da metni verir, AI yalnız o kaynaktan
 * haber taslağı yazar. Haber taslak olarak kalır; editör kontrol listesini okuyup yayınlar.
 */
export function NewsDraftAssistant({ games = [], hasContent = false, onDraft }) {
  const [open, setOpen] = useState(!hasContent);
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  const canSubmit = sourceUrl.trim() || sourceText.trim().length >= 200;

  const handleGenerate = async () => {
    if (!canSubmit || loading) return;
    if (hasContent && !window.confirm('Formdaki başlık, metin ve SEO alanları AI taslağıyla değiştirilecek. Devam edilsin mi?')) {
      return;
    }
    setLoading(true);
    try {
      const result = await generateAiContent('news_draft', {
        sourceUrl: sourceUrl.trim(),
        sourceText: sourceText.trim(),
        notes: notes.trim(),
        games: games.map((g) => g.name),
        categories: NEWS_CATEGORIES,
      });
      if (!result.data) throw new Error('AI yanıtı işlenemedi. Tekrar deneyin.');
      onDraft(result.data);
      setOpen(false);
      toast.success('Taslak hazır. Kontrol listesini okuyup kaydedin.');
    } catch (err) {
      toast.error(err.message || 'Taslak oluşturulamadı');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-xl border border-violet-200 bg-violet-50/60">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600 text-white">
            <Sparkles size={16} aria-hidden />
          </span>
          <span>
            <span className="block text-sm font-bold text-warm-900">Kaynaktan taslak oluştur</span>
            <span className="block text-xs text-warm-600">
              Kaynağı ver, AI yalnız ondan yazsın. Haber taslak kalır, sen kontrol edip yayınlarsın.
            </span>
          </span>
        </span>
        <ChevronDown size={18} className={`shrink-0 text-warm-500 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      {open && (
        <div className="space-y-3 border-t border-violet-200 px-4 pb-4 pt-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-warm-700">Kaynak linki</label>
            <div className="relative">
              <Link2 size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-warm-400" aria-hidden />
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                className="w-full rounded-lg border border-warm-200 py-2 pl-9 pr-3 text-sm"
                placeholder="https://… resmi duyuru, mağaza sayfası ya da yayıncı blogu"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-warm-700">
              Kaynak metni <span className="font-normal text-warm-500">(link açılmazsa ya da daha güvenli olsun istersen yapıştır)</span>
            </label>
            <textarea
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              rows={5}
              className="w-full rounded-lg border border-warm-200 px-3 py-2 text-sm"
              placeholder="Duyurunun metnini buraya yapıştır. En az birkaç paragraf olsun."
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-warm-700">Editör notu <span className="font-normal text-warm-500">(isteğe bağlı)</span></label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-warm-200 px-3 py-2 text-sm"
              placeholder="Örn. Türkiye çıkış saatine ve Netflix şartına odaklan"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-warm-500">
              Kaynakta olmayan tarih, fiyat ve saat yazılmaz. Eksikler kontrol listesine düşer.
            </p>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={!canSubmit || loading}
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <Sparkles size={15} aria-hidden />}
              {loading ? 'Taslak yazılıyor…' : 'Taslak oluştur'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/** Yayından önce doğrulanacaklar — taslak uygulandıktan sonra formun üstünde kalır */
export function NewsDraftChecklist({ items = [], sourceUrl = '', onDismiss }) {
  const [checked, setChecked] = useState(() => new Set());
  if (!items.length && !sourceUrl) return null;

  const toggle = (index) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  return (
    <section className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3">
      <div className="mb-2 flex items-start justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-bold text-amber-900">
          <AlertTriangle size={16} aria-hidden />
          Yayından önce kontrol et ({checked.size}/{items.length})
        </p>
        <button type="button" onClick={onDismiss} className="text-amber-700 hover:text-amber-900" aria-label="Kontrol listesini kapat">
          <X size={16} />
        </button>
      </div>
      {items.length > 0 ? (
        <ul className="space-y-1.5">
          {items.map((item, index) => (
            <li key={index}>
              <label className="flex cursor-pointer items-start gap-2 text-sm text-amber-900">
                <input type="checkbox" checked={checked.has(index)} onChange={() => toggle(index)} className="mt-0.5" />
                <span className={checked.has(index) ? 'line-through opacity-60' : ''}>{item}</span>
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-amber-900">AI ek bir şüphe bildirmedi; yine de tarih ve isimleri kaynakla karşılaştır.</p>
      )}
      {sourceUrl && (
        <p className="mt-2 text-xs text-amber-800">
          Kaynak:{' '}
          <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
            {sourceUrl}
          </a>
        </p>
      )}
    </section>
  );
}
