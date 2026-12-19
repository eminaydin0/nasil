import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Save,
  Loader2,
  FileText,
  BookOpen,
  Shield,
  Cookie,
  Megaphone,
  ExternalLink,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import toast from 'react-hot-toast';
import { Button, useConfirm } from '../ui';
import { AdminCard, AdminBadge, AdminIconButton, AdminFormSection, AdminField, adminInput } from './adminUi';

const CONTENT_SECTIONS = [
  { key: 'cultural_heritage', label: 'Kültürel Miras', hint: 'Hakkımızda & ana sayfa hikaye bloğu', icon: BookOpen },
  { key: 'kullanim_kosullari', label: 'Kullanım Koşulları', hint: '/kullanim-kosullari', icon: FileText },
  { key: 'gizlilik_politikasi', label: 'Gizlilik Politikası', hint: '/gizlilik', icon: Shield },
  { key: 'cerez_politikasi', label: 'Çerez Politikası', hint: '/cerez-politikasi', icon: Cookie },
  { key: 'reklam_verin', label: 'Reklam Verin', hint: '/reklam-verin', icon: Megaphone },
];

const DEFAULTS = {
  cultural_heritage: {
    title: 'Kültürel Mirasımız',
    subtitle: 'Geleneksel Oyunlarımızı Yaşatıyoruz',
    content:
      'Geleneksel Türk oyunları, yüzyıllardır nesilden nesile aktarılan kültürel mirasımızın önemli bir parçasıdır.',
  },
  kullanim_kosullari: {
    title: 'Kullanım Koşulları',
    subtitle: 'Son güncelleme: Ocak 2026',
    content: 'Kullanım koşulları metnini buradan düzenleyebilirsiniz. Paragraflar arasında boş satır bırakın.',
  },
  gizlilik_politikasi: {
    title: 'Gizlilik Politikası',
    subtitle: 'Son güncelleme: Ocak 2026',
    content: 'Gizlilik politikası metnini buradan düzenleyebilirsiniz. Paragraflar arasında boş satır bırakın.',
  },
  cerez_politikasi: {
    title: 'Çerez Politikası',
    subtitle: 'Son güncelleme: Ocak 2026',
    content: 'Çerez politikası metnini buradan düzenleyebilirsiniz. Paragraflar arasında boş satır bırakın.',
  },
  reklam_verin: {
    title: 'Reklam Verin',
    subtitle: 'Markanızı oyunseverlere ulaştırın',
    content:
      'Reklam Verin sayfası metnini buradan düzenleyebilirsiniz. Paragraflar arasında boş satır bırakın.',
  },
};

const LEGAL_KEYS = ['kullanim_kosullari', 'gizlilik_politikasi', 'cerez_politikasi', 'reklam_verin'];

function ContentManager() {
  const confirm = useConfirm();
  const formRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeSection, setActiveSection] = useState('cultural_heritage');
  const [content, setContent] = useState({
    title: '',
    subtitle: '',
    content: '',
  });
  const [original, setOriginal] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);

  const loadContent = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('site_content')
        .select('*')
        .eq('section_key', activeSection)
        .single();

      const defaults = DEFAULTS[activeSection] || DEFAULTS.cultural_heritage;

      if (error) {
        if (error.code === 'PGRST116') {
          setContent(defaults);
          setOriginal(defaults);
          setUpdatedAt(null);
        } else {
          throw error;
        }
      } else {
        const next = {
          title: data.title || defaults.title,
          subtitle: data.subtitle || defaults.subtitle,
          content: data.content || defaults.content,
        };
        setContent(next);
        setOriginal(next);
        setUpdatedAt(data.updated_at || null);
      }
    } catch (error) {
      console.error('Error loading content:', error);
      toast.error('İçerik yüklenirken hata oluştu');
      const fallback = DEFAULTS[activeSection] || DEFAULTS.cultural_heritage;
      setContent(fallback);
      setOriginal(fallback);
      setUpdatedAt(null);
    } finally {
      setLoading(false);
    }
  }, [activeSection]);

  useEffect(() => {
    loadContent();
  }, [loadContent]);

  const dirty =
    !loading &&
    !!original &&
    (content.title !== original.title || content.subtitle !== original.subtitle || content.content !== original.content);

  const handleSave = async (e) => {
    e?.preventDefault();
    setSaving(true);

    try {
      const now = new Date().toISOString();
      const { error } = await supabase.from('site_content').upsert(
        {
          section_key: activeSection,
          title: content.title,
          subtitle: content.subtitle,
          content: content.content,
          updated_at: now,
        },
        { onConflict: 'section_key' },
      );

      if (error) throw error;

      setOriginal(content);
      setUpdatedAt(now);
      toast.success('İçerik kaydedildi — sayfa bir sonraki ziyaretçide güncel olur.');
    } catch (error) {
      console.error('Error saving content:', error);
      toast.error('Kayıt başarısız');
    } finally {
      setSaving(false);
    }
  };

  /** Kaydedilmemiş değişiklik varsa bölüm değiştirmeden önce sor */
  const switchSection = async (key) => {
    if (key === activeSection) return;
    if (dirty) {
      const ok = await confirm({
        type: 'warning',
        title: 'Kaydedilmemiş değişiklikler',
        description: 'Bu bölümdeki değişiklikler kaybolacak. Yine de geçilsin mi?',
        confirmText: 'Kaydetmeden geç',
        cancelText: 'Vazgeç',
      });
      if (!ok) return;
    }
    setActiveSection(key);
  };

  const meta = CONTENT_SECTIONS.find((s) => s.key === activeSection);
  const Icon = meta?.icon;
  const legalSection = LEGAL_KEYS.includes(activeSection);
  const pagePath = meta?.hint?.startsWith('/') ? meta.hint : null;

  const body = content.content || '';
  const paragraphCount = body.split(/\n\s*\n/).filter((p) => p.trim()).length;
  const wordCount = body.trim() ? body.trim().split(/\s+/).length : 0;

  return (
    <div className="grid items-start gap-3 lg:grid-cols-[240px_minmax(0,1fr)]">
      {/* Bölüm listesi */}
      <AdminCard padding={false} className="lg:sticky lg:top-3">
        <div className="border-b border-warm-200/70 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-warm-500">
          Sayfa metinleri
        </div>
        <ul className="p-1">
          {CONTENT_SECTIONS.map(({ key, label, hint, icon: ItemIcon }) => {
            const on = key === activeSection;
            return (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => switchSection(key)}
                  aria-current={on ? 'true' : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                    on ? 'bg-orange-50 text-orange-800' : 'text-charcoal-900 hover:bg-warm-100/70'
                  }`}
                >
                  <ItemIcon size={15} className={on ? 'text-orange-600' : 'text-warm-400'} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{label}</span>
                    <span className={`block truncate text-[11px] ${on ? 'text-orange-700/70' : 'text-warm-500'}`}>{hint}</span>
                  </span>
                  {on && dirty && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" title="Kaydedilmemiş değişiklik" />}
                </button>
              </li>
            );
          })}
        </ul>
      </AdminCard>

      {/* Düzenleyici */}
      <AdminCard padding={false}>
        <div className="flex flex-wrap items-center gap-2.5 border-b border-warm-200/70 px-4 py-2.5">
          {Icon && (
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-orange-50 text-orange-600">
              <Icon size={16} aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-bold text-charcoal-900">{meta?.label} düzenle</h3>
            <p className="truncate text-xs text-warm-500">
              {meta?.hint}
              {updatedAt && ` · Son kayıt: ${new Date(updatedAt).toLocaleString('tr-TR')}`}
            </p>
          </div>
          {dirty && (
            <AdminBadge tone="amber" dot>
              Kaydedilmedi
            </AdminBadge>
          )}
          {pagePath && <AdminIconButton icon={ExternalLink} label="Sayfayı aç" href={pagePath} />}
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin text-orange-500" size={24} aria-hidden />
          </div>
        ) : (
          <form
            ref={formRef}
            onSubmit={handleSave}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                formRef.current?.requestSubmit();
              }
            }}
          >
            <div className="p-4">
              <AdminFormSection title="Başlıklar">
                <div className="grid gap-3 md:grid-cols-2">
                  <AdminField label="Ana başlık" required>
                    <input
                      type="text"
                      value={content.title}
                      onChange={(e) => setContent({ ...content, title: e.target.value })}
                      className={adminInput}
                      required
                    />
                  </AdminField>
                  <AdminField label="Alt başlık" hint={legalSection ? 'Örn: Son güncelleme: Ocak 2026' : undefined}>
                    <input
                      type="text"
                      value={content.subtitle}
                      onChange={(e) => setContent({ ...content, subtitle: e.target.value })}
                      className={adminInput}
                    />
                  </AdminField>
                </div>
              </AdminFormSection>

              <AdminFormSection
                title="İçerik gövdesi"
                description={
                  legalSection
                    ? 'Boş satırlar ile paragrafları ayırın; uzun yasal metinleri tek seferde yapıştırabilirsiniz.'
                    : 'Paragraflar arasında boş satır bırakın.'
                }
              >
                <textarea
                  aria-label="İçerik gövdesi"
                  rows={legalSection ? 18 : 8}
                  value={content.content}
                  onChange={(e) => setContent({ ...content, content: e.target.value })}
                  className={`${adminInput} resize-y font-mono text-[13px] leading-relaxed`}
                  required
                />
                <div className="flex gap-3 text-[11px] tabular-nums text-warm-500">
                  <span>{paragraphCount} paragraf</span>
                  <span>{wordCount.toLocaleString('tr-TR')} kelime</span>
                  <span>{body.length.toLocaleString('tr-TR')} karakter</span>
                </div>
              </AdminFormSection>
            </div>

            <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 rounded-b-[0.875rem] border-t border-warm-200/70 bg-[#faf9f7] px-4 py-2.5">
              <span className="hidden text-xs text-warm-500 sm:inline">Ctrl/⌘ + Enter ile kaydet</span>
              <div className="ml-auto flex gap-2">
                {dirty && (
                  <Button type="button" variant="ghost" size="md" onClick={() => setContent(original)}>
                    Geri al
                  </Button>
                )}
                <Button type="submit" variant="primary" size="md" loading={saving} iconLeft={!saving ? Save : undefined}>
                  {saving ? 'Kaydediliyor…' : 'Değişiklikleri yayınla'}
                </Button>
              </div>
            </div>
          </form>
        )}
      </AdminCard>
    </div>
  );
}

export default ContentManager;
