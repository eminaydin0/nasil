import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Trash2,
  Upload,
  X,
  Image as ImageIcon,
  PlayCircle,
  HelpCircle,
  Clock,
  Gamepad2,
  Plus,
  Loader2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { uploadGameImage, uploadMultipleGameImages, deleteGameImage } from '../../lib/supabase';
import toast from 'react-hot-toast';
import { useConfirm, Modal, Button } from '../ui';
import { AdminFormSection, AdminField, adminInput } from './adminUi';
import GameSeoPreview from './GameSeoPreview';
import GameModalDigitalFields from './GameModalDigitalFields';
import AiAssistButton from './AiAssistButton';
import { AI_TASKS } from '../../lib/ai';
import {
  emptyDigitalInfo,
  normalizeDigitalInfo,
  cleanDigitalInfoForSave,
  isDigitalGameCategory,
} from '../../constants/digitalGames';
import { slugify } from '../../utils/slugify';
import { isStockImageUrl } from '../../constants/media';
import { isBundledGameImage, needsWebpReupload } from '../../lib/coverImage';
import { toWebpFile } from '../../lib/imageFile';

const FORM_ID = 'game-modal-form';

/** Birden fazla kontrol içeren alanlar için etiket (AdminField bir <label> olduğundan burada kullanılmaz). */
function FieldLabel({ children, required, action }) {
  return (
    <div className="mb-1 flex items-center justify-between gap-2">
      <span className="text-xs font-semibold text-warm-700">
        {children}
        {required && <span className="ml-0.5 text-orange-600">*</span>}
      </span>
      {action}
    </div>
  );
}

function AddRowButton({ onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-semibold text-orange-600 transition-colors hover:bg-orange-50 hover:text-orange-700"
    >
      <Plus size={13} />
      {children}
    </button>
  );
}

function RemoveRowButton({ onClick, label = 'Kaldır' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-warm-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
    >
      <Trash2 size={15} />
    </button>
  );
}

function generateSlug(name) {
  return slugify(name) || 'game';
}

// Oyun verisini form formatına normalleştir (eski oyunlar için uyumluluk)
function normalizeGameToFormData(game, defaultCategory) {
  if (!game) {
    return {
      id: null,
      name: '',
      slug: '',
      category: defaultCategory,
      players: '',
      difficulty: 'Kolay',
      image: '',
      gallery: [],
      shortDescription: '',
      description: '',
      rules: [''],
      tips: [''],
      videoUrl: '',
      videoTitle: '',
      playTimeMinutes: '',
      faq: [],
      digitalInfo: emptyDigitalInfo(),
    };
  }

  // gallery: [{image_url}] veya ['url1','url2'] formatlarını destekle
  let gallery = [];
  if (Array.isArray(game.gallery)) {
    gallery = game.gallery.map((item) =>
      typeof item === 'string' ? item : (item?.image_url || item?.url || '')
    ).filter(Boolean);
  }

  // rules ve tips: null/undefined veya string ise diziye çevir
  const rules = Array.isArray(game.rules) && game.rules.length > 0
    ? game.rules
    : (game.rules ? [String(game.rules)] : ['']);
  const tips = Array.isArray(game.tips) && game.tips.length > 0
    ? game.tips
    : (game.tips ? [String(game.tips)] : ['']);

  // FAQ: [{question, answer}] dizisi (eski oyunlarda yok)
  const faq = Array.isArray(game.faq)
    ? game.faq.filter((item) => item && (item.question || item.answer))
    : [];

  return {
    id: game.id,
    name: game.name || '',
    slug: game.slug || generateSlug(game.name),
    category: game.category || defaultCategory,
    players: game.players || '',
    difficulty: game.difficulty || 'Kolay',
    image: game.image || '',
    gallery,
    shortDescription: game.shortDescription ?? game.short_description ?? '',
    description: game.description ?? '',
    rules,
    tips,
    videoUrl: game.videoUrl ?? game.video_url ?? '',
    videoTitle: game.videoTitle ?? game.video_title ?? '',
    playTimeMinutes: game.playTimeMinutes ?? game.play_time_minutes ?? '',
    faq,
    digitalInfo: normalizeDigitalInfo(game.digitalInfo ?? game.digital_info),
  };
}

function GameModal({ game, categories = [], onSave, onClose }) {
  const confirm = useConfirm();
  const categoryNames = categories?.length > 0 ? categories.map((c) => c.name) : [];
  const defaultCategory = categoryNames[0] || 'Dış Mekan';
  const options = [...new Set([...(categoryNames || []), game?.category].filter(Boolean))];

  const initialFormData = useMemo(
    () => normalizeGameToFormData(game, defaultCategory),
    [game?.id]
  );

  const [formData, setFormData] = useState(initialFormData);
  const [uploading, setUploading] = useState(false);
  const [converting, setConverting] = useState(false);
  const [imagePreview, setImagePreview] = useState(initialFormData.image || '');
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);

  // Kaydedilmemiş değişiklik var mı? (kapatırken sorulur)
  const dirty = useMemo(
    () => JSON.stringify(formData) !== JSON.stringify(initialFormData),
    [formData, initialFormData]
  );

  const requestClose = () => {
    if (dirty && !window.confirm('Kaydedilmemiş değişiklikler kaybolacak. Kapatılsın mı?')) return;
    onClose();
  };

  // Oyun değiştiğinde formu senkronize et (eski oyunlar için önemli)
  useEffect(() => {
    const normalized = normalizeGameToFormData(game, defaultCategory);
    setFormData(normalized);
    setImagePreview(normalized.image || '');
  }, [game?.id]);

  // Ana resim yükleme
  const handleMainImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Dosya boyutu kontrolü (5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Dosya boyutu 5MB\'dan küçük olmalıdır!');
      return;
    }

    // Dosya tipi kontrolü
    if (!file.type.startsWith('image/')) {
      toast.error('Sadece resim dosyaları yüklenebilir!');
      return;
    }

    setUploading(true);
    const slug = (formData.slug || generateSlug(formData.name) || `game-${formData.id || Date.now()}`).replace(/[^a-z0-9-]/g, '-');
    
    try {
      const imageUrl = await uploadGameImage(file, slug || 'game');
      if (imageUrl) {
        setFormData({ ...formData, image: imageUrl });
        setImagePreview(imageUrl);
        toast.success('Resim başarıyla yüklendi!');
      } else {
        toast.error('Resim yüklenemedi!');
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Resim yüklenirken hata oluştu!');
    } finally {
      setUploading(false);
    }
  };

  const reconvertCover = async () => {
    const url = formData.image;
    if (!needsWebpReupload(url)) return;
    setConverting(true);
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('fetch');
      const blob = await response.blob();
      const file = new File([blob], 'kapak', { type: blob.type || 'image/jpeg' });
      const webp = await toWebpFile(file);
      const slug = (formData.slug || generateSlug(formData.name) || 'game').replace(/[^a-z0-9-]/g, '-');
      const uploaded = await uploadGameImage(webp, slug);
      if (!uploaded) throw new Error('upload');
      setFormData((prev) => ({ ...prev, image: uploaded }));
      setImagePreview(uploaded);
      toast.success('Webp hazır. Kaydet’e basınca yazılır.');
    } catch {
      toast.error('Çevrilemedi. Bilgisayardan yükle.');
    } finally {
      setConverting(false);
    }
  };

  // Galeri resimleri yükleme
  const handleGalleryUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    // Dosya boyutu kontrolü
    const invalidFiles = files.filter(f => f.size > 5 * 1024 * 1024);
    if (invalidFiles.length > 0) {
      toast.error('Bazı dosyalar 5MB\'dan büyük!');
      return;
    }

    setUploading(true);
    const slug = (formData.slug || generateSlug(formData.name) || `game-${formData.id || Date.now()}`).replace(/[^a-z0-9-]/g, '-');
    
    try {
      const imageUrls = await uploadMultipleGameImages(files, slug || 'game');
      if (imageUrls.length > 0) {
        const newGallery = [...(formData.gallery || []), ...imageUrls];
        setFormData({ ...formData, gallery: newGallery });
        toast.success(`${imageUrls.length} resim yüklendi!`);
      } else {
        toast.error('Resimler yüklenemedi!');
      }
    } catch (error) {
      console.error('Gallery upload error:', error);
      toast.error('Resimler yüklenirken hata oluştu!');
    } finally {
      setUploading(false);
    }
  };

  // Galeri resmini silme
  const handleRemoveGalleryImage = async (imageUrl, index) => {
    const ok = await confirm({
      type: 'danger',
      title: 'Resmi sil',
      description: 'Bu galeri resmini silmek istediğinizden emin misiniz?',
      confirmText: 'Evet, Sil',
      cancelText: 'Vazgeç',
    });
    if (!ok) return;
    const newGallery = formData.gallery.filter((_, i) => i !== index);
    setFormData({ ...formData, gallery: newGallery });
    if (imageUrl.includes('supabase')) {
      await deleteGameImage(imageUrl);
    }
    toast.success('Resim silindi!');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const slug = formData.slug || generateSlug(formData.name);
    // FAQ icindeki tamamen bos kayitlari at
    const cleanedFaq = (formData.faq || []).filter(
      (item) => (item.question || '').trim() && (item.answer || '').trim()
    );
    const playTime = formData.playTimeMinutes === '' || formData.playTimeMinutes == null
      ? null
      : Number(formData.playTimeMinutes) || null;

    setSaving(true);
    try {
      await onSave({
      ...formData,
      slug,
      faq: cleanedFaq,
      playTimeMinutes: playTime,
      videoUrl: (formData.videoUrl || '').trim() || null,
      videoTitle: (formData.videoTitle || '').trim() || null,
      digitalInfo: isDigitalGameCategory(formData.category)
        ? cleanDigitalInfoForSave(formData.digitalInfo)
        : null,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRuleChange = (index, value) => {
    const newRules = [...formData.rules];
    newRules[index] = value;
    setFormData({ ...formData, rules: newRules });
  };

  const handleTipChange = (index, value) => {
    const newTips = [...formData.tips];
    newTips[index] = value;
    setFormData({ ...formData, tips: newTips });
  };

  const addRule = () => {
    setFormData({ ...formData, rules: [...formData.rules, ''] });
  };

  const addTip = () => {
    setFormData({ ...formData, tips: [...formData.tips, ''] });
  };

  const removeRule = (index) => {
    const newRules = formData.rules.filter((_, i) => i !== index);
    setFormData({ ...formData, rules: newRules });
  };

  const removeTip = (index) => {
    const newTips = formData.tips.filter((_, i) => i !== index);
    setFormData({ ...formData, tips: newTips });
  };

  // FAQ handlers
  const handleFaqChange = (index, field, value) => {
    const newFaq = [...(formData.faq || [])];
    newFaq[index] = { ...(newFaq[index] || {}), [field]: value };
    setFormData({ ...formData, faq: newFaq });
  };

  const addFaq = () => {
    setFormData({ ...formData, faq: [...(formData.faq || []), { question: '', answer: '' }] });
  };

  const removeFaq = (index) => {
    const newFaq = (formData.faq || []).filter((_, i) => i !== index);
    setFormData({ ...formData, faq: newFaq });
  };

  const isDigital = isDigitalGameCategory(formData.category);
  const coverProblem = !formData.image || isStockImageUrl(formData.image) || isBundledGameImage(formData.image);

  return (
    <Modal
      open
      onClose={onClose}
      title={game ? 'Oyunu Düzenle' : 'Yeni Oyun Ekle'}
      description={
        game
          ? `${game.name} · zorunlu alanlar * ile işaretli`
          : 'Zorunlu alanları (*) doldurun; kaydettikten sonra sitede görünür.'
      }
      icon={Gamepad2}
      size="2xl"
      closeOnOverlay={false}
      dirty={dirty}
      onSubmit={() => {
        if (!saving) formRef.current?.requestSubmit();
      }}
      footer={
        <>
          <Button type="button" variant="secondary" size="md" onClick={requestClose} disabled={saving}>
            İptal
          </Button>
          <Button type="submit" form={FORM_ID} variant="primary" size="md" loading={saving} disabled={uploading}>
            {game ? 'Güncelle' : 'Kaydet'}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} ref={formRef} onSubmit={handleSubmit}>
        {/* 1) Temel bilgiler */}
        <AdminFormSection title="Temel bilgiler" description="Oyunun adı, kategorisi ve kaç kişiyle oynandığı.">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <AdminField label="Oyun adı" required>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className={adminInput}
                placeholder="Örn: Saklambaç"
                required
              />
            </AdminField>

            <AdminField label="Kategori" required hint="Yeni kategori, Kategoriler sayfasından eklenir.">
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className={adminInput}
                required
              >
                {options.length > 0 ? (
                  options.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="Kağıt Oyunları">Kağıt Oyunları</option>
                    <option value="Masa Oyunları">Masa Oyunları</option>
                    <option value="Kutu Oyunları">Kutu Oyunları</option>
                    <option value="Zeka Oyunları">Zeka Oyunları</option>
                    <option value="Dış Mekan">Dış Mekan</option>
                    <option value="İç Mekan">İç Mekan</option>
                  </>
                )}
              </select>
            </AdminField>

            <AdminField label="Oyuncu sayısı" required>
              <input
                type="text"
                value={formData.players}
                onChange={(e) => setFormData({ ...formData, players: e.target.value })}
                className={adminInput}
                placeholder="Örn: 3+ kişi"
                required
              />
            </AdminField>

            <AdminField label="Zorluk" required>
              <select
                value={formData.difficulty}
                onChange={(e) => setFormData({ ...formData, difficulty: e.target.value })}
                className={adminInput}
                required
              >
                <option value="Kolay">Kolay</option>
                <option value="Orta">Orta</option>
                <option value="Zor">Zor</option>
              </select>
            </AdminField>
          </div>
        </AdminFormSection>

        {/* 2) Görseller */}
        <AdminFormSection title="Görseller" description="Kapak zorunlu; galeri isteğe bağlı. Dosya başına en fazla 5MB.">
          <div>
            <FieldLabel required>Ana görsel (kapak)</FieldLabel>
            <div className="flex items-start gap-3">
              <div className="grid h-[72px] w-24 shrink-0 place-items-center overflow-hidden rounded-lg border border-warm-200 bg-warm-50 sm:h-24 sm:w-36">
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Kapak önizleme"
                    width="144"
                    height="96"
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImageIcon size={22} className="text-warm-300" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <input
                  type="url"
                  value={formData.image}
                  onChange={(e) => {
                    setFormData({ ...formData, image: e.target.value });
                    setImagePreview(e.target.value);
                  }}
                  className={adminInput}
                  placeholder="https://… adresi yapıştır veya dosya yükle"
                  aria-label="Kapak görseli adresi"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-warm-200 bg-white px-3 text-xs font-semibold text-warm-700 transition-colors hover:border-orange-300 hover:text-orange-700 ${
                      uploading ? 'pointer-events-none opacity-60' : ''
                    }`}
                  >
                    {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                    {uploading ? 'Yükleniyor...' : 'Bilgisayardan yükle'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleMainImageUpload}
                      className="hidden"
                      disabled={uploading}
                    />
                  </label>
                  {needsWebpReupload(formData.image) && (
                    <button
                      type="button"
                      onClick={reconvertCover}
                      disabled={converting || uploading}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
                    >
                      {converting ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                      {converting ? 'Çevriliyor...' : 'Yeniden yükle ve webp’e çevir'}
                    </button>
                  )}
                </div>
                {coverProblem && (
                  <p className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700">
                    <AlertTriangle size={13} className="mt-px shrink-0" />
                    {!formData.image
                      ? 'Kapak boş. Kaydetmeden önce kendi görselini yükle.'
                      : 'Bu adres stok, ortak ya da sitede olmayan bir dosya. Ziyaretçi üretilen kapağı görür. Kendi görselini yükle.'}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div>
            <FieldLabel>
              Galeri resimleri
              <span className="ml-1.5 font-normal text-warm-500">
                (isteğe bağlı{formData.gallery?.length ? ` · ${formData.gallery.length} resim` : ''})
              </span>
            </FieldLabel>
            <div className="flex flex-wrap gap-2">
              {(formData.gallery || []).map((imgUrl, index) => (
                <div key={index} className="group relative">
                  <img
                    src={imgUrl}
                    alt={`Galeri ${index + 1}`}
                    width="96"
                    height="72"
                    loading="lazy"
                    className="h-[72px] w-24 rounded-lg border border-warm-200 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveGalleryImage(imgUrl, index)}
                    title="Resmi sil"
                    aria-label="Resmi sil"
                    className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-md bg-charcoal-900/70 text-white transition-colors hover:bg-rose-600"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
              <label
                className={`flex h-[72px] w-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-warm-300 text-center text-[11px] font-semibold text-warm-500 transition-colors hover:border-orange-400 hover:text-orange-600 ${
                  uploading ? 'pointer-events-none opacity-60' : ''
                }`}
              >
                {uploading ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                {uploading ? 'Yükleniyor...' : 'Resim ekle'}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleGalleryUpload}
                  className="hidden"
                  disabled={uploading}
                />
              </label>
            </div>
            <p className="mt-1 text-xs text-warm-500">Birden fazla resmi aynı anda seçebilirsin.</p>
          </div>
        </AdminFormSection>

        {/* 3) Açıklama ve kurallar */}
        <AdminFormSection title="Açıklama ve kurallar" description="Oyun sayfasında görünen metinler.">
          <div className="flex flex-col gap-2 rounded-lg border border-violet-100 bg-violet-50/60 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-violet-800">
              Oyun adını yazdıktan sonra AI ile açıklama, kurallar ve ipuçları önerebilirsin.
            </p>
            <AiAssistButton
              task={AI_TASKS.GAME_CONTENT}
              payload={{
                name: formData.name,
                category: formData.category,
                players: formData.players,
              }}
              disabled={!formData.name?.trim()}
              className="shrink-0 self-start sm:self-auto"
              onResult={(data) => {
                setFormData((prev) => ({
                  ...prev,
                  shortDescription: data.shortDescription || prev.shortDescription,
                  description: data.description || prev.description,
                  rules: Array.isArray(data.rules) && data.rules.length ? data.rules : prev.rules,
                  tips: Array.isArray(data.tips) && data.tips.length ? data.tips : prev.tips,
                }));
              }}
            />
          </div>

          <AdminField label="Kısa açıklama" required hint={`${(formData.shortDescription || '').length} karakter · kartlarda ve aramada görünür`}>
            <input
              type="text"
              value={formData.shortDescription}
              onChange={(e) => setFormData({ ...formData, shortDescription: e.target.value })}
              className={adminInput}
              required
            />
          </AdminField>

          <AdminField label="Detaylı açıklama" required>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className={`${adminInput} min-h-[96px] resize-y`}
              rows="4"
              required
            />
          </AdminField>

          <div>
            <FieldLabel required action={<AddRowButton onClick={addRule}>Kural ekle</AddRowButton>}>
              {isDigital ? 'Nasıl oynanır' : 'Oyun kuralları'}
            </FieldLabel>
            <ol className="space-y-1.5">
              {formData.rules.map((rule, index) => (
                <li key={index} className="flex items-center gap-1.5">
                  <span className="w-5 shrink-0 text-right text-xs font-semibold tabular-nums text-warm-400">{index + 1}.</span>
                  <input
                    type="text"
                    value={rule}
                    onChange={(e) => handleRuleChange(index, e.target.value)}
                    className={adminInput}
                    placeholder={`Kural ${index + 1}`}
                    required
                  />
                  {formData.rules.length > 1 && <RemoveRowButton onClick={() => removeRule(index)} label="Kuralı sil" />}
                </li>
              ))}
            </ol>
          </div>

          <div>
            <FieldLabel required action={<AddRowButton onClick={addTip}>İpucu ekle</AddRowButton>}>
              İpuçları
            </FieldLabel>
            <ol className="space-y-1.5">
              {formData.tips.map((tip, index) => (
                <li key={index} className="flex items-center gap-1.5">
                  <span className="w-5 shrink-0 text-right text-xs font-semibold tabular-nums text-warm-400">{index + 1}.</span>
                  <input
                    type="text"
                    value={tip}
                    onChange={(e) => handleTipChange(index, e.target.value)}
                    className={adminInput}
                    placeholder={`İpucu ${index + 1}`}
                    required
                  />
                  {formData.tips.length > 1 && <RemoveRowButton onClick={() => removeTip(index)} label="İpucunu sil" />}
                </li>
              ))}
            </ol>
          </div>
        </AdminFormSection>

        {/* 4) Dijital oyun bilgileri (yalnız dijital kategorilerde) */}
        <GameModalDigitalFields
          category={formData.category}
          digitalInfo={formData.digitalInfo}
          onChange={(digitalInfo) => setFormData({ ...formData, digitalInfo })}
        />

        {/* 5) SEO */}
        <AdminFormSection
          title="SEO zenginleştirmeleri"
          description="Google zengin sonuçları için. Hepsi isteğe bağlı."
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <AdminField
              label={
                <span className="inline-flex items-center gap-1">
                  <PlayCircle size={13} className="text-orange-500" /> Video URL (YouTube/Vimeo)
                </span>
              }
              hint="Video carousel sonuçlarına girer (VideoObject schema)."
            >
              <input
                type="url"
                value={formData.videoUrl}
                onChange={(e) => setFormData({ ...formData, videoUrl: e.target.value })}
                className={adminInput}
                placeholder="https://youtube.com/watch?v=..."
              />
            </AdminField>

            <AdminField
              label={
                <span className="inline-flex items-center gap-1">
                  <Clock size={13} className="text-orange-500" /> Tahmini oyun süresi (dakika)
                </span>
              }
              hint="Boş bırakırsan rozet ve schema'da gösterilmez."
            >
              <input
                type="number"
                min="1"
                max="600"
                value={formData.playTimeMinutes}
                onChange={(e) => setFormData({ ...formData, playTimeMinutes: e.target.value })}
                className={adminInput}
                placeholder="Örn: 45"
              />
            </AdminField>

            {formData.videoUrl && (
              <AdminField label="Video başlığı (opsiyonel)" className="sm:col-span-2">
                <input
                  type="text"
                  value={formData.videoTitle}
                  onChange={(e) => setFormData({ ...formData, videoTitle: e.target.value })}
                  className={adminInput}
                  placeholder="Boş bırakırsan oyun adından otomatik üretilir"
                />
              </AdminField>
            )}
          </div>

          <div>
            <FieldLabel action={<AddRowButton onClick={addFaq}>Soru ekle</AddRowButton>}>
              <span className="inline-flex items-center gap-1">
                <HelpCircle size={13} className="text-orange-500" /> Sık sorulan sorular (FAQ)
                {formData.faq.length > 0 && <span className="font-normal text-warm-500">· {formData.faq.length}</span>}
              </span>
            </FieldLabel>
            <p className="mb-2 text-xs text-warm-500">
              FAQPage rich snippet'i için. Eklediğin sorular Google sonuçlarında öne çıkan kutucuk olarak görünebilir.
            </p>
            {formData.faq.length === 0 ? (
              <p className="rounded-lg border border-dashed border-warm-200 px-3 py-3 text-center text-xs text-warm-400">
                Henüz soru yok. "Soru ekle" ile başla.
              </p>
            ) : (
              <div className="space-y-2">
                {formData.faq.map((item, index) => (
                  <div key={index} className="flex gap-2 rounded-lg border border-warm-200 bg-[#faf9f7] p-2">
                    <span className="mt-2 w-5 shrink-0 text-right text-xs font-semibold tabular-nums text-warm-400">{index + 1}.</span>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <input
                        type="text"
                        value={item.question || ''}
                        onChange={(e) => handleFaqChange(index, 'question', e.target.value)}
                        className={adminInput}
                        placeholder="Soru (örn: Bu oyunda kaç kart kullanılır?)"
                        aria-label={`Soru ${index + 1}`}
                      />
                      <textarea
                        value={item.answer || ''}
                        onChange={(e) => handleFaqChange(index, 'answer', e.target.value)}
                        className={`${adminInput} resize-y`}
                        rows="2"
                        placeholder="Cevap (kısa ve net olsun, Google için ideal)"
                        aria-label={`Cevap ${index + 1}`}
                      />
                    </div>
                    <RemoveRowButton onClick={() => removeFaq(index)} label="Bu soruyu sil" />
                  </div>
                ))}
              </div>
            )}
          </div>

          <GameSeoPreview formData={formData} />
        </AdminFormSection>
      </form>
    </Modal>
  );
}

export default GameModal;
