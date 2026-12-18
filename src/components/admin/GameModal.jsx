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

__JSX__