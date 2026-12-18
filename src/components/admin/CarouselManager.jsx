import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Save,
  Upload,
  Image as ImageIcon,
  ArrowUp,
  ArrowDown,
  Gamepad2,
  Images,
  ExternalLink,
  ChevronDown,
  Loader2,
  X,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import toast from 'react-hot-toast';
import { useConfirm, Modal, Button } from '../ui';
import {
  AdminToolbar,
  AdminSearchInput,
  AdminFilterSelect,
  AdminTableWrap,
  AdminPagination,
  AdminBadge,
  AdminIconButton,
  AdminEmpty,
  AdminFormSection,
  AdminField,
  adminInput,
} from './adminUi';
import { usePagination } from './usePagination';

const HERO_MAX_EDGE = 1600;
const HERO_TARGET_BYTES = 160 * 1024;

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

/** Yeni slayt görselleri tam boy PNG olarak değil, hero ölçüsünde WebP gider. */
async function compressHeroImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, HERO_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  let quality = 0.72;
  let blob = await canvasToBlob(canvas, 'image/webp', quality);
  const type = blob ? 'image/webp' : 'image/jpeg';
  if (!blob) {
    blob = await canvasToBlob(canvas, 'image/jpeg', quality);
  }
  if (!blob) throw new Error('Görsel sıkıştırılamadı');

  while (blob.size > HERO_TARGET_BYTES && quality > 0.45) {
    quality = Math.round((quality - 0.08) * 100) / 100;
    const next = await canvasToBlob(canvas, type, quality);
    if (!next || next.size >= blob.size) break;
    blob = next;
  }

  return blob;
}

const initialSlideState = {
  title: '',
  description: '',
  image_url: '',
  badge: 'ÖNE ÇIKAN',
  button_text: 'Kuralı Ne?',
  button_link: '/oyunlar',
  order_index: 0,
  is_active: true,
};

const norm = (s) => (s || '').toLocaleLowerCase('tr-TR');

/** Hero carousel slayt yönetimi */
function CarouselManager({ games = [] }) {
  const confirm = useConfirm();
  const formRef = useRef(null);
  const [slides, setSlides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [currentSlide, setCurrentSlide] = useState(null);
  const [originalSlide, setOriginalSlide] = useState(null);
  const [uploading, setUploading] = useState(false);

  // Liste filtreleri
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Game selector state
  const [showGameSelector, setShowGameSelector] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchSlides();
  }, []);

  const fetchSlides = async () => {
    try {
      const { data, error } = await supabase
        .from('carousel_slides')
        .select('*')
        .order('order_index', { ascending: true });

      if (error) throw error;
      setSlides(data || []);
    } catch (error) {
      console.error('Error fetching slides:', error);
      toast.error('Slaytlar yüklenirken hata oluştu');
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (e) => {
    try {
      setUploading(true);
      const file = e.target.files[0];
      if (!file) return;

      const blob = await compressHeroImage(file);
      const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
      const fileName = `${Math.random().toString(36).slice(2)}.${ext}`;
      const filePath = `carousel/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('game-images')
        .upload(filePath, blob, {
          contentType: blob.type,
          cacheControl: '31536000',
        });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('game-images')
        .getPublicUrl(filePath);

      setCurrentSlide(prev => ({ ...prev, image_url: publicUrl }));
      toast.success('Resim yüklendi');
    } catch (error) {
      console.error('Error uploading image:', error);
      toast.error('Resim yüklenirken hata oluştu');
    } finally {
      setUploading(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    try {
      setLoading(true);

      if (currentSlide.id) {
        const { error } = await supabase
          .from('carousel_slides')
          .update(currentSlide)
          .eq('id', currentSlide.id);
        if (error) throw error;
        toast.success('Slayt güncellendi');
      } else {
        const { error } = await supabase
          .from('carousel_slides')
          .insert([{ ...currentSlide, order_index: slides.length }]);
        if (error) throw error;
        toast.success('Yeni slayt eklendi');
      }

      setIsEditing(false);
      setCurrentSlide(null);
      setOriginalSlide(null);
      fetchSlides();
    } catch (error) {
      console.error('Error saving slide:', error);
      toast.error('Kaydedilirken hata oluştu');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    const slide = slides.find((s) => s.id === id);
    const ok = await confirm({
      type: 'danger',
      title: 'Slaytı sil',
      description: slide?.title
        ? `"${slide.title}" slaytı kalıcı olarak silinecek.`
        : 'Bu slayt kalıcı olarak silinecek.',
      confirmText: 'Evet, Sil',
      cancelText: 'Vazgeç',
    });
    if (!ok) return;

    try {
      const { error } = await supabase
        .from('carousel_slides')
        .delete()
        .eq('id', id);

      if (error) throw error;
      toast.success('Slayt silindi');
      fetchSlides();
    } catch (error) {
      console.error('Error deleting slide:', error);
      toast.error('Silinirken hata oluştu');
    }
  };

  /** Satırdan hızlı aktif/pasif */
  const handleToggleActive = async (slide) => {
    const next = !slide.is_active;
    setSlides((prev) => prev.map((s) => (s.id === slide.id ? { ...s, is_active: next } : s)));
    try {
      const { error } = await supabase
        .from('carousel_slides')
        .update({ is_active: next })
        .eq('id', slide.id);
      if (error) throw error;
      toast.success(next ? 'Slayt yayında' : 'Slayt gizlendi');
    } catch (error) {
      console.error('Error toggling slide:', error);
      toast.error('Durum güncellenemedi');
      fetchSlides();
    }
  };

  const handleMove = async (index, direction) => {
    if (
      (direction === 'up' && index === 0) ||
      (direction === 'down' && index === slides.length - 1)
    ) return;

    const newSlides = [...slides];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;

    // Swap order_index
    const tempOrder = newSlides[index].order_index;
    newSlides[index].order_index = newSlides[targetIndex].order_index;
    newSlides[targetIndex].order_index = tempOrder;

    // Swap positions in array
    [newSlides[index], newSlides[targetIndex]] = [newSlides[targetIndex], newSlides[index]];

    setSlides(newSlides);

    // Update in DB
    try {
      const updates = newSlides.map(s => ({
        id: s.id,
        order_index: s.order_index
      }));

      for (const update of updates) {
        await supabase
          .from('carousel_slides')
          .update({ order_index: update.order_index })
          .eq('id', update.id);
      }
    } catch (error) {
      console.error('Error reordering slides:', error);
      toast.error('Sıralama güncellenirken hata oluştu');
      fetchSlides(); // Revert on error
    }
  };

  const handleGameSelect = (game) => {
    setCurrentSlide(prev => ({
      ...prev,
      title: game.name,
      description: game.shortDescription || (game.description ? game.description.substring(0, 150) + '...' : ''),
      image_url: game.image,
      button_link: `/oyun/${game.slug}`,
      button_text: 'Kuralı Ne?'
    }));
    setShowGameSelector(false);
    toast.success(`${game.name} bilgileri aktarıldı`);
  };

  const openEditor = (slide) => {
    setCurrentSlide(slide);
    setOriginalSlide(slide);
    setIsEditing(true);
  };

  const closeEditor = () => {
    setIsEditing(false);
    setCurrentSlide(null);
    setOriginalSlide(null);
    setShowGameSelector(false);
    setSearchTerm('');
  };

  const setField = (key) => (e) => setCurrentSlide((prev) => ({ ...prev, [key]: e.target.value }));

  const dirty = useMemo(
    () => !!currentSlide && JSON.stringify(currentSlide) !== JSON.stringify(originalSlide),
    [currentSlide, originalSlide]
  );

  const filteredGames = useMemo(() => {
    const q = norm(searchTerm);
    return games.filter((g) => norm(g.name).includes(q));
  }, [games, searchTerm]);

  const hasActiveFilters = search.trim() !== '' || statusFilter !== 'all';
  const filtered = useMemo(() => {
    const q = norm(search.trim());
    return slides.filter((s) => {
      if (statusFilter === 'active' && !s.is_active) return false;
      if (statusFilter === 'passive' && s.is_active) return false;
      if (!q) return true;
      return [s.title, s.description, s.badge, s.button_link].some((v) => norm(v).includes(q));
    });
  }, [slides, search, statusFilter]);

  const pager = usePagination(filtered, { resetKey: `${search}|${statusFilter}` });
  const activeCount = slides.filter((s) => s.is_active).length;
  const editingIndex = currentSlide?.id ? slides.findIndex((s) => s.id === currentSlide.id) : -1;

  return (
    <div className="space-y-3">
      <AdminToolbar
        search={
          <AdminSearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Başlık, açıklama, rozet veya link ara…"
          />
        }
        filters={
          <AdminFilterSelect value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Durum filtresi">
            <option value="all">Tüm durumlar ({slides.length})</option>
            <option value="active">Aktif ({activeCount})</option>
            <option value="passive">Pasif ({slides.length - activeCount})</option>
          </AdminFilterSelect>
        }
        onClear={() => {
          setSearch('');
          setStatusFilter('all');
        }}
        hasActiveFilters={hasActiveFilters}
        resultCount={filtered.length}
        actions={
          <Button type="button" variant="primary" size="md" iconLeft={Plus} onClick={() => openEditor(initialSlideState)}>
            Yeni Slayt
          </Button>
        }
      />

      {loading && slides.length === 0 ? (
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin text-orange-500" size={24} />
        </div>
      ) : slides.length === 0 ? (
        <AdminEmpty
          icon={Images}
          title="Henüz hiç slayt eklenmemiş."
          description="Ana sayfanın üstündeki büyük alanda dönecek ilk slaytı ekleyin."
          action={
            <Button type="button" size="sm" iconLeft={Plus} onClick={() => openEditor(initialSlideState)}>
              Yeni Slayt
            </Button>
          }
        />
      ) : (
        <AdminTableWrap footer={<AdminPagination {...pager} />}>
          <table className="min-w-[760px]">
            <thead>
              <tr>
                <th className="w-[88px]">Sıra</th>
                <th>Slayt</th>
                <th>Buton</th>
                <th>Durum</th>
                <th className="text-right">İşlemler</th>
              </tr>
            </thead>
            <tbody>
              {pager.items.length === 0 && (
                <tr>
                  <td colSpan={5} className="!py-10 text-center text-warm-500">
                    Filtreye uyan slayt yok.
                  </td>
                </tr>
              )}
              {pager.items.map((slide) => {
                const index = slides.indexOf(slide);
                return (
                  <tr key={slide.id}>
                    <td>
                      <div className="flex items-center gap-0.5">
                        <span className="w-5 text-center text-xs font-bold tabular-nums text-warm-500">{index + 1}</span>
                        <AdminIconButton
                          icon={ArrowUp}
                          label={hasActiveFilters ? 'Sıralamak için filtreleri temizleyin' : 'Yukarı taşı'}
                          onClick={() => handleMove(index, 'up')}
                          disabled={index === 0 || hasActiveFilters}
                          className="!h-7 !w-7"
                        />
                        <AdminIconButton
                          icon={ArrowDown}
                          label={hasActiveFilters ? 'Sıralamak için filtreleri temizleyin' : 'Aşağı taşı'}
                          onClick={() => handleMove(index, 'down')}
                          disabled={index === slides.length - 1 || hasActiveFilters}
                          className="!h-7 !w-7"
                        />
                      </div>
                    </td>
                    <td>
                      <div className="flex min-w-0 items-center gap-3">
                        {slide.image_url ? (
                          <img
                            loading="lazy"
                            width="56"
                            height="36"
                            src={slide.image_url}
                            alt=""
                            className="h-9 w-14 shrink-0 rounded-md bg-warm-100 object-cover"
                          />
                        ) : (
                          <span className="grid h-9 w-14 shrink-0 place-items-center rounded-md bg-warm-100 text-warm-400">
                            <ImageIcon size={14} />
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditor(slide)}
                              className="truncate text-left font-semibold text-charcoal-900 hover:text-orange-700"
                            >
                              {slide.title || 'Başlıksız slayt'}
                            </button>
                            {slide.badge && <AdminBadge tone="gray">{slide.badge}</AdminBadge>}
                          </div>
                          <div className="line-clamp-1 max-w-[520px] text-xs text-warm-500">{slide.description}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="text-xs font-semibold text-charcoal-900">{slide.button_text || '—'}</div>
                      <div className="max-w-[180px] truncate font-mono text-[11px] text-warm-500">{slide.button_link}</div>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(slide)}
                        title={slide.is_active ? 'Pasife al' : 'Aktif et'}
                        className="rounded-md"
                      >
                        <AdminBadge tone={slide.is_active ? 'green' : 'gray'} dot>
                          {slide.is_active ? 'Aktif' : 'Pasif'}
                        </AdminBadge>
                      </button>
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-0.5">
                        {slide.button_link && (
                          <AdminIconButton icon={ExternalLink} label="Bağlantıyı aç" href={slide.button_link} />
                        )}
                        <AdminIconButton icon={Edit2} label="Düzenle" tone="brand" onClick={() => openEditor(slide)} />
                        <AdminIconButton icon={Trash2} label="Sil" tone="danger" onClick={() => handleDelete(slide.id)} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </AdminTableWrap>
      )}

      <Modal
        open={isEditing && !!currentSlide}
        onClose={closeEditor}
        title={currentSlide?.id ? 'Slaytı Düzenle' : 'Yeni Slayt Ekle'}
        description="Görsel, başlık ve buton linki ana sayfa hero alanında görünür."
        icon={Images}
        size="xl"
        closeOnOverlay={false}
        dirty={dirty}
        onSubmit={() => formRef.current?.requestSubmit()}
        footer={
          <>
            <Button type="button" variant="secondary" size="md" onClick={closeEditor}>
              İptal
            </Button>
            <Button
              type="submit"
              form="carousel-slide-form"
              variant="primary"
              size="md"
              iconLeft={Save}
              loading={loading && isEditing}
              disabled={uploading}
            >
              Kaydet
            </Button>
          </>
        }
      >
        {currentSlide && (
          <form id="carousel-slide-form" ref={formRef} onSubmit={handleSubmit}>
            {/* Hızlı doldurma: oyundan bilgi çek */}
            <div className="mb-4 overflow-hidden rounded-lg border border-warm-200">
              <button
                type="button"
                onClick={() => setShowGameSelector(!showGameSelector)}
                className="flex w-full items-center justify-between gap-2 bg-[#faf9f7] px-3 py-2 text-left text-[13px] transition-colors hover:bg-warm-100/70"
              >
                <span className="flex items-center gap-2 font-semibold text-charcoal-900">
                  <Gamepad2 size={15} className="text-orange-600" />
                  Mevcut bir oyundan bilgi çek
                  <span className="hidden font-normal text-warm-500 sm:inline">— başlık, açıklama, görsel ve link dolar</span>
                </span>
                <ChevronDown size={15} className={`shrink-0 text-warm-500 transition-transform ${showGameSelector ? 'rotate-180' : ''}`} />
              </button>

              {showGameSelector && (
                <div className="border-t border-warm-200 p-2.5">
                  <div className="relative mb-2">
                    <input
                      type="text"
                      placeholder="Oyun ara..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className={`${adminInput} h-8 py-1`}
                      autoFocus
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto rounded-md border border-warm-100">
                    {filteredGames.length > 0 ? (
                      <div className="divide-y divide-warm-100">
                        {filteredGames.map((game) => (
                          <button
                            key={game.id}
                            type="button"
                            onClick={() => handleGameSelect(game)}
                            className="group flex w-full items-center gap-2.5 px-2.5 py-1.5 text-left transition-colors hover:bg-orange-50"
                          >
                            <img
                              loading="lazy"
                              width="28"
                              height="28"
                              src={game.image}
                              alt=""
                              className="h-7 w-7 rounded-md bg-warm-100 object-cover"
                            />
                            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-charcoal-900 group-hover:text-orange-700">
                              {game.name}
                            </span>
                            <span className="truncate text-xs text-warm-500">{game.category}</span>
                            <span className="text-xs font-bold text-orange-600 opacity-0 transition-opacity group-hover:opacity-100">
                              Seç
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3 text-center text-xs text-warm-500">Oyun bulunamadı</div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <AdminFormSection title="Görsel" description="Önerilen boyut: 1920×1080px veya benzer oranlar. Yüklenen görsel otomatik WebP'ye sıkıştırılır.">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-lg border border-warm-200 bg-warm-50 sm:w-64">
                  {currentSlide.image_url ? (
                    <img src={currentSlide.image_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-warm-300">
                      <ImageIcon size={28} />
                    </div>
                  )}
                  {uploading && (
                    <div className="absolute inset-0 grid place-items-center bg-white/70 text-xs font-semibold text-orange-700">
                      <span className="inline-flex items-center gap-1.5">
                        <Loader2 size={14} className="animate-spin" /> Yükleniyor...
                      </span>
                    </div>
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex flex-wrap gap-2">
                    <label
                      className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-warm-200 bg-white px-3 text-[13px] font-semibold text-charcoal-900 hover:bg-warm-50 ${
                        uploading ? 'pointer-events-none opacity-50' : ''
                      }`}
                    >
                      <Upload size={14} />
                      {currentSlide.image_url ? 'Değiştir' : 'Resim yükle'}
                      <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                    </label>
                    {currentSlide.image_url && (
                      <button
                        type="button"
                        onClick={() => setCurrentSlide((prev) => ({ ...prev, image_url: '' }))}
                        className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[13px] font-semibold text-warm-600 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <X size={14} /> Kaldır
                      </button>
                    )}
                  </div>
                  <AdminField label="ya da görsel URL'si">
                    <input
                      type="text"
                      value={currentSlide.image_url || ''}
                      onChange={setField('image_url')}
                      placeholder="https://…"
                      className={`${adminInput} font-mono text-xs`}
                    />
                  </AdminField>
                </div>
              </div>
            </AdminFormSection>

            <AdminFormSection title="Metinler">
              <AdminField label="Başlık" required>
                <input type="text" value={currentSlide.title} onChange={setField('title')} className={adminInput} required />
              </AdminField>
              <AdminField label="Açıklama" hint={`${(currentSlide.description || '').length} karakter`}>
                <textarea
                  value={currentSlide.description}
                  onChange={setField('description')}
                  rows={3}
                  className={`${adminInput} resize-y`}
                />
              </AdminField>
              <AdminField label="Rozet" hint="Başlığın üstündeki küçük etiket, ör. ÖNE ÇIKAN">
                <input type="text" value={currentSlide.badge} onChange={setField('badge')} className={adminInput} />
              </AdminField>
            </AdminFormSection>

            <AdminFormSection title="Buton / bağlantı">
              <div className="grid gap-3 sm:grid-cols-2">
                <AdminField label="Buton Metni">
                  <input type="text" value={currentSlide.button_text} onChange={setField('button_text')} className={adminInput} />
                </AdminField>
                <AdminField label="Buton Linki" hint="Site içi yol (/oyun/…) ya da tam adres">
                  <input
                    type="text"
                    value={currentSlide.button_link}
                    onChange={setField('button_link')}
                    className={`${adminInput} font-mono text-xs`}
                  />
                </AdminField>
              </div>
            </AdminFormSection>

            <AdminFormSection title="Sıra ve durum">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={!!currentSlide.is_active}
                    onChange={(e) => setCurrentSlide((prev) => ({ ...prev, is_active: e.target.checked }))}
                    className="h-4 w-4"
                  />
                  <span className="text-[13px] font-semibold text-charcoal-900">Aktif</span>
                  <span className="text-xs text-warm-500">— pasif slaytlar ana sayfada gösterilmez</span>
                </label>
                <span className="text-xs text-warm-500">
                  {editingIndex >= 0
                    ? `Sıra: ${editingIndex + 1} / ${slides.length} · listeden oklarla değiştirilir`
                    : `Yeni slayt sona eklenir (${slides.length + 1}. sıra)`}
                </span>
              </div>
            </AdminFormSection>
          </form>
        )}
      </Modal>
    </div>
  );
}

export default CarouselManager;
