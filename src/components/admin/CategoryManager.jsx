import { useState, useEffect, useMemo } from 'react';
import { Plus, Pencil, Trash2, Loader2, Eye, EyeOff, FolderTree, Upload, X, Search, Image as ImageIcon } from 'lucide-react';
import { supabase, uploadCategoryImage, deleteGameImage } from '../../lib/supabase';
import toast from 'react-hot-toast';
import { useConfirm, Modal, Button } from '../ui';
import {
  AdminCard,
  AdminTableWrap,
  AdminSearchInput,
  AdminToolbar,
  AdminFilterSelect,
  AdminPagination,
  AdminBadge,
  AdminIconButton,
  AdminEmpty,
  AdminFormSection,
  AdminField,
  adminInput,
} from './adminUi';
import { usePagination } from './usePagination';

const COLOR_OPTIONS = [
  { value: 'red', label: 'Kırmızı', hex: '#ef4444' },
  { value: 'orange', label: 'Turuncu', hex: '#f97316' },
  { value: 'amber', label: 'Amber', hex: '#f59e0b' },
  { value: 'green', label: 'Yeşil', hex: '#22c55e' },
  { value: 'emerald', label: 'Emerald', hex: '#10b981' },
  { value: 'teal', label: 'Teal', hex: '#14b8a6' },
  { value: 'blue', label: 'Mavi', hex: '#3b82f6' },
  { value: 'cyan', label: 'Cyan', hex: '#06b6d4' },
  { value: 'indigo', label: 'İndigo', hex: '#6366f1' },
  { value: 'purple', label: 'Mor', hex: '#a855f7' },
  { value: 'fuchsia', label: 'Fuchsia', hex: '#d946ef' },
  { value: 'pink', label: 'Pembe', hex: '#ec4899' },
  { value: 'gray', label: 'Gri', hex: '#9ca3af' },
];

function getColorHex(value) {
  return COLOR_OPTIONS.find((c) => c.value === value)?.hex || '#9ca3af';
}

function getColorLabel(value) {
  return COLOR_OPTIONS.find((c) => c.value === value)?.label || value || '—';
}

function CategoryManager() {
  const confirm = useConfirm();
  const [categories, setCategories] = useState([]);
  const [gameCounts, setGameCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imagePreview, setImagePreview] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  // Form açıldığındaki hâli: değişiklik var mı (dirty) kontrolü için
  const [initialForm, setInitialForm] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    image_url: '',
    color: 'orange',
    order_index: 0,
    is_active: true,
  });

  const loadCategories = async () => {
    try {
      setLoading(true);
      const [catResult, gamesResult] = await Promise.all([
        supabase.from('categories').select('*').order('order_index', { ascending: true }),
        supabase.from('games').select('category'),
      ]);

      if (catResult.error) throw catResult.error;
      setCategories(catResult.data || []);

      if (gamesResult.data) {
        const counts = {};
        gamesResult.data.forEach((g) => {
          counts[g.category] = (counts[g.category] || 0) + 1;
        });
        setGameCounts(counts);
      }
    } catch (error) {
      console.error('Error loading categories:', error);
      toast.error('Kategoriler yüklenirken hata oluştu');
      setCategories([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      image_url: '',
      color: 'orange',
      order_index: categories.length + 1,
      is_active: true,
    });
    setImagePreview('');
    setEditingId(null);
    setShowForm(false);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Dosya boyutu 5MB'dan küçük olmalıdır");
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast.error('Sadece resim dosyaları yüklenebilir');
      return;
    }

    setUploading(true);
    try {
      const url = await uploadCategoryImage(file, formData.name || 'kategori');
      if (url) {
        setFormData((prev) => ({ ...prev, image_url: url }));
        setImagePreview(url);
        toast.success('Kategori görseli yüklendi');
      } else {
        toast.error('Görsel yüklenemedi');
      }
    } catch {
      toast.error('Yükleme hatası');
    } finally {
      setUploading(false);
    }
  };

  const handleClearImage = async () => {
    const url = formData.image_url;
    setFormData((prev) => ({ ...prev, image_url: '' }));
    setImagePreview('');
    if (url?.includes('supabase')) {
      await deleteGameImage(url);
    }
  };

  const handleEdit = (cat) => {
    setFormData({
      name: cat.name,
      description: cat.description || '',
      image_url: cat.image_url || '',
      color: cat.color || 'orange',
      order_index: cat.order_index || 0,
      is_active: cat.is_active ?? true,
    });
    setInitialForm({
      name: cat.name,
      description: cat.description || '',
      image_url: cat.image_url || '',
      color: cat.color || 'orange',
      order_index: cat.order_index || 0,
      is_active: cat.is_active ?? true,
    });
    setImagePreview(cat.image_url || '');
    setEditingId(cat.id);
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (saving) return;
    if (!formData.name.trim()) {
      toast.error('Kategori adı zorunludur');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        const { error } = await supabase
          .from('categories')
          .update({
            name: formData.name.trim(),
            description: formData.description.trim() || null,
            image_url: formData.image_url.trim() || null,
            color: formData.color,
            order_index: formData.order_index,
            is_active: formData.is_active,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingId);

        if (error) throw error;
        toast.success('Kategori güncellendi');
      } else {
        const { error } = await supabase.from('categories').insert([
          {
            name: formData.name.trim(),
            description: formData.description.trim() || null,
            image_url: formData.image_url.trim() || null,
            color: formData.color,
            order_index: formData.order_index || categories.length + 1,
            is_active: formData.is_active,
          },
        ]);

        if (error) throw error;
        toast.success('Kategori eklendi');
      }
      resetForm();
      loadCategories();
    } catch (error) {
      console.error('Error saving category:', error);
      if (error.code === '23505') {
        toast.error('Bu isimde bir kategori zaten mevcut');
      } else {
        toast.error('Kategori kaydedilirken hata oluştu');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat) => {
    const gameCount = gameCounts[cat.name] || 0;
    const ok = await confirm({
      type: 'danger',
      title: `"${cat.name}" kategorisini sil`,
      description:
        gameCount > 0
          ? `Bu kategoride ${gameCount} oyun bulunuyor. Kategoriyi silersen bu oyunlar kategorisiz kalır. Devam etmek istiyor musun?`
          : 'Bu kategoriyi kalıcı olarak silmek istediğinizden emin misiniz?',
      confirmText: 'Evet, Sil',
      cancelText: 'Vazgeç',
      requireText: gameCount > 0 ? 'SIL' : '',
    });
    if (!ok) return;

    try {
      const { error } = await supabase.from('categories').delete().eq('id', cat.id);

      if (error) throw error;
      toast.success('Kategori silindi');
      loadCategories();
      if (editingId === cat.id) resetForm();
    } catch (error) {
      console.error('Error deleting category:', error);
      toast.error('Kategori silinirken hata oluştu');
    }
  };

  const handleToggleActive = async (cat) => {
    try {
      const { error } = await supabase
        .from('categories')
        .update({ is_active: !cat.is_active, updated_at: new Date().toISOString() })
        .eq('id', cat.id);

      if (error) throw error;
      toast.success(cat.is_active ? 'Kategori pasifleştirildi' : 'Kategori aktifleştirildi');
      loadCategories();
    } catch (error) {
      console.error('Error toggling category:', error);
      toast.error('İşlem başarısız');
    }
  };

  const activeCount = categories.filter((c) => c.is_active).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories.filter((c) => {
      if (statusFilter === 'active' && !c.is_active) return false;
      if (statusFilter === 'inactive' && c.is_active) return false;
      if (!q) return true;
      return (
        c.name?.toLowerCase().includes(q) ||
        c.description?.toLowerCase().includes(q)
      );
    });
  }, [categories, search, statusFilter]);

  const openNewForm = () => {
    const blank = {
      name: '',
      description: '',
      image_url: '',
      color: 'orange',
      order_index: categories.length + 1,
      is_active: true,
    };
    setFormData(blank);
    setInitialForm(blank);
    setImagePreview('');
    setEditingId(null);
    setShowForm(true);
  };

  const pager = usePagination(filtered, { resetKey: `${search}|${statusFilter}` });
  const hasActiveFilters = Boolean(search) || statusFilter !== 'all';
  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
  };
  const dirty = showForm && initialForm != null && JSON.stringify(formData) !== JSON.stringify(initialForm);
  const previewUrl = imagePreview || formData.image_url;

  if (loading) {
    return (
      <AdminCard className="flex items-center justify-center gap-2 py-10 text-[13px] text-warm-500">
        <Loader2 className="h-4 w-4 animate-spin text-orange-500" /> Kategoriler yükleniyor…
      </AdminCard>
    );
  }

  return (
    <div className="space-y-3">
      <AdminToolbar
        search={
          <AdminSearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Kategori adı veya açıklama ile ara…"
          />
        }
        filters={
          <AdminFilterSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Durum filtresi"
          >
            <option value="all">Tüm durumlar ({categories.length})</option>
            <option value="active">Aktif ({activeCount})</option>
            <option value="inactive">Pasif ({categories.length - activeCount})</option>
          </AdminFilterSelect>
        }
        onClear={clearFilters}
        hasActiveFilters={hasActiveFilters}
        resultCount={filtered.length}
        actions={
          <Button type="button" variant="primary" size="md" iconLeft={Plus} onClick={openNewForm}>
            Yeni Kategori
          </Button>
        }
      />

      <Modal
        open={showForm}
        onClose={resetForm}
        title={editingId ? 'Kategoriyi Düzenle' : 'Yeni Kategori Ekle'}
        description="Kategori adı, renk ve sıralama sitede görünümü etkiler."
        icon={FolderTree}
        size="xl"
        closeOnOverlay={false}
        dirty={dirty}
        onSubmit={() => handleSubmit()}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={saving}
              onClick={() => {
                if (dirty && !window.confirm('Kaydedilmemiş değişiklikler kaybolacak. Kapatılsın mı?')) return;
                resetForm();
              }}
            >
              İptal
            </Button>
            <Button type="submit" form="category-form" variant="primary" size="md" loading={saving} disabled={uploading}>
              {editingId ? 'Güncelle' : 'Ekle'}
            </Button>
          </>
        }
      >
        <form id="category-form" onSubmit={handleSubmit}>
          <AdminFormSection title="Temel bilgiler">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_7rem]">
              <AdminField label="Kategori adı" required>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className={adminInput}
                  placeholder="Örn: Kağıt Oyunları"
                  required
                />
              </AdminField>
              <AdminField label="Sıra" hint="Küçük önce gelir">
                <input
                  type="number"
                  min="1"
                  value={formData.order_index}
                  onChange={(e) => setFormData({ ...formData, order_index: parseInt(e.target.value) || 1 })}
                  className={`${adminInput} tabular-nums`}
                />
              </AdminField>
            </div>
            <AdminField label="Açıklama">
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows="2"
                className={`${adminInput} resize-y`}
                placeholder="Kategori hakkında kısa açıklama"
              />
            </AdminField>
          </AdminFormSection>

          <AdminFormSection title="Görünüm" description="Kart görseli ve rengi; görsel yoksa renk kullanılır.">
            <div>
              <span className="mb-1 block text-xs font-semibold text-warm-700">Kategori görseli</span>
              <div className="flex items-start gap-3">
                <div className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-lg border border-warm-200 bg-warm-50">
                  {previewUrl ? (
                    <img loading="lazy" width="64" height="64" src={previewUrl} alt="Kategori önizleme" className="h-full w-full object-cover" />
                  ) : (
                    <ImageIcon size={18} className="text-warm-300" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <input
                    type="url"
                    value={formData.image_url}
                    onChange={(e) => {
                      setFormData({ ...formData, image_url: e.target.value });
                      setImagePreview(e.target.value);
                    }}
                    className={adminInput}
                    placeholder="URL yapıştır veya bilgisayardan yükle"
                    aria-label="Kategori görseli adresi"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-warm-200 bg-white px-3 text-xs font-semibold text-warm-700 transition-colors hover:border-orange-300 hover:text-orange-700 ${
                        uploading ? 'pointer-events-none opacity-60' : ''
                      }`}
                    >
                      {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                      {uploading ? 'Yükleniyor...' : 'Bilgisayardan yükle'}
                      <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={handleImageUpload} />
                    </label>
                    {previewUrl && (
                      <button
                        type="button"
                        onClick={handleClearImage}
                        className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-warm-600 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      >
                        <X size={13} /> Görseli kaldır
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-warm-700">
                Renk <span className="font-normal text-warm-500">· {getColorLabel(formData.color)}</span>
              </span>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Renk">
                {COLOR_OPTIONS.map((c) => {
                  const isActive = formData.color === c.value;
                  return (
                    <button
                      key={c.value}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      onClick={() => setFormData({ ...formData, color: c.value })}
                      className={`grid h-7 w-7 place-items-center rounded-lg transition-shadow ${
                        isActive ? 'ring-2 ring-charcoal-900 ring-offset-2' : 'ring-1 ring-inset ring-black/10 hover:ring-black/30'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      title={c.label}
                    >
                      {isActive && <span className="text-[11px] font-bold text-white">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex cursor-pointer select-none items-center justify-between gap-3 rounded-lg border border-warm-200 px-3 py-2">
              <span>
                <span className="block text-[13px] font-semibold text-charcoal-900">Aktif</span>
                <span className="block text-xs text-warm-500">Kapalıysa kategori sitede görünmez.</span>
              </span>
              <input
                type="checkbox"
                checked={formData.is_active}
                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                className="h-4 w-4 cursor-pointer rounded border-warm-300"
              />
            </label>
          </AdminFormSection>
        </form>
      </Modal>

      {categories.length === 0 ? (
        <AdminEmpty
          icon={FolderTree}
          title="Henüz kategori yok"
          description="“Yeni Kategori” ile ilkini ekleyin."
          action={
            <Button type="button" variant="primary" size="sm" iconLeft={Plus} onClick={openNewForm}>
              Yeni Kategori
            </Button>
          }
        />
      ) : (
        <AdminTableWrap footer={<AdminPagination {...pager} />}>
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 py-10 text-center text-warm-500">
              <Search size={20} className="text-warm-400" />
              <p className="text-[13px] font-semibold text-charcoal-900">Sonuç bulunamadı</p>
              <p className="text-xs">Arama veya filtreleri değiştirmeyi deneyin.</p>
              <button type="button" onClick={clearFilters} className="mt-1 text-xs font-semibold text-orange-600 hover:text-orange-700">
                Filtreleri temizle
              </button>
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th className="hidden w-14 sm:table-cell">Sıra</th>
                  <th>Kategori</th>
                  <th className="hidden sm:table-cell">
                    <span className="flex justify-end">Oyun</span>
                  </th>
                  <th className="hidden md:table-cell">Renk</th>
                  <th className="hidden sm:table-cell">Durum</th>
                  <th className="w-28">
                    <span className="flex justify-end">İşlem</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pager.items.map((cat) => {
                  const gameCount = gameCounts[cat.name] || 0;
                  const hex = getColorHex(cat.color);
                  return (
                    <tr key={cat.id}>
                      <td className="hidden text-xs font-semibold tabular-nums text-warm-500 sm:table-cell">{cat.order_index}</td>
                      <td>
                        <div className="flex min-w-0 items-center gap-2.5">
                          {cat.image_url ? (
                            <img
                              loading="lazy"
                              width="36"
                              height="36"
                              src={cat.image_url}
                              alt=""
                              className={`h-9 w-9 shrink-0 rounded-md object-cover ring-1 ring-black/5 ${!cat.is_active ? 'opacity-50 grayscale' : ''}`}
                            />
                          ) : (
                            <span
                              className={`h-9 w-9 shrink-0 rounded-md ring-1 ring-inset ring-black/10 ${!cat.is_active ? 'opacity-50' : ''}`}
                              style={{ backgroundColor: hex }}
                            />
                          )}
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => handleEdit(cat)}
                              className={`block max-w-[9.5rem] truncate text-left font-semibold hover:text-orange-600 sm:max-w-none ${cat.is_active ? 'text-charcoal-900' : 'text-warm-500'}`}
                            >
                              {cat.name}
                            </button>
                            {cat.description && (
                              <div className="max-w-[9.5rem] truncate text-xs text-warm-500 sm:max-w-xs lg:max-w-md">{cat.description}</div>
                            )}
                            <div className="text-[11px] text-warm-500 sm:hidden">
                              {gameCount} oyun · <span className="font-semibold">#{cat.order_index}</span>
                              {!cat.is_active && <span className="font-semibold text-rose-600"> · Pasif</span>}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="hidden text-right tabular-nums sm:table-cell">
                        <span className={gameCount > 0 ? 'font-semibold text-charcoal-900' : 'text-warm-400'}>{gameCount}</span>
                      </td>
                      <td className="hidden md:table-cell">
                        <span className="inline-flex items-center gap-1.5 text-xs text-warm-600">
                          <span className="h-3.5 w-3.5 rounded ring-1 ring-inset ring-black/10" style={{ backgroundColor: hex }} />
                          {getColorLabel(cat.color)}
                        </span>
                      </td>
                      <td className="hidden sm:table-cell">
                        {cat.is_active ? (
                          <AdminBadge tone="green" dot>
                            Aktif
                          </AdminBadge>
                        ) : (
                          <AdminBadge tone="gray" dot>
                            Pasif
                          </AdminBadge>
                        )}
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-0.5">
                          <AdminIconButton
                            icon={cat.is_active ? EyeOff : Eye}
                            label={cat.is_active ? 'Pasifleştir' : 'Aktifleştir'}
                            tone={cat.is_active ? 'default' : 'success'}
                            onClick={() => handleToggleActive(cat)}
                          />
                          <AdminIconButton icon={Pencil} label="Düzenle" tone="brand" onClick={() => handleEdit(cat)} />
                          <AdminIconButton icon={Trash2} label="Sil" tone="danger" onClick={() => handleDelete(cat)} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </AdminTableWrap>
      )}
    </div>
  );
}

export default CategoryManager;
