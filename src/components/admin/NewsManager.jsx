import { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Eye,
  EyeOff,
  Newspaper,
  Save,
  Star,
  Upload,
  ImageIcon,
  ExternalLink,
  Copy,
  X,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import { needsWebpReupload, isUnsplashUrl, isSharedPexelsUrl } from '../../lib/coverImage';
import { toWebpFile } from '../../lib/imageFile';
import { notifyIndexNow } from '../../lib/indexNow';
import { supabase, uploadNewsImage, deleteGameImage } from '../../lib/supabase';
import toast from 'react-hot-toast';
import { useConfirm, Modal, Button } from '../ui';
import {
  AdminToolbar,
  AdminSearchInput,
  AdminFilterSelect,
  AdminTableWrap,
  AdminPagination,
  AdminTabs,
  AdminBadge,
  AdminIconButton,
  AdminEmpty,
  AdminBulkBar,
  AdminBulkButton,
  AdminFormSection,
  AdminField,
  adminInput,
} from './adminUi';
import { usePagination } from './usePagination';
import { slugify } from '../../utils/slugify';
import { calculateReadTimeMinutes, NEWS_CATEGORIES } from '../../utils/newsContent';
import { analyzeNewsSeo } from '../../lib/newsAlgorithm';
import NewsSeoPreview from './NewsSeoPreview';
import NewsContentEditor from './NewsContentEditor';
import { NewsDraftAssistant, NewsDraftChecklist } from './NewsDraftAssistant';

const CHECKBOX = 'h-4 w-4 cursor-pointer rounded border-warm-300 align-middle';

const seoTone = (score) => (score >= 80 ? 'green' : score >= 60 ? 'amber' : 'red');

function SortHeader({ column, children, align = 'left', sort, onSort }) {
  const active = sort.key === column;
  const Icon = active ? (sort.dir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <button
      type="button"
      onClick={() => onSort(column)}
      className={`group inline-flex items-center gap-1 uppercase hover:text-charcoal-900 ${active ? 'text-charcoal-900' : ''} ${
        align === 'right' ? 'flex-row-reverse' : ''
      }`}
    >
      {children}
      <Icon size={12} className={active ? 'text-orange-600' : 'text-warm-300 group-hover:text-warm-500'} />
    </button>
  );
}

/** Taslak / Yayında anahtarı — kaydet düğmesinin yanında durur */
function StatusSwitch({ published, onChange }) {
  const btn = 'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors';
  return (
    <div role="radiogroup" aria-label="Yayın durumu" className="inline-flex shrink-0 rounded-lg border border-warm-200 bg-white p-0.5">
      <button
        type="button"
        role="radio"
        aria-checked={!published}
        onClick={() => onChange(false)}
        className={`${btn} ${!published ? 'bg-charcoal-900 text-white' : 'text-warm-500 hover:text-charcoal-900'}`}
      >
        <EyeOff size={13} /> Taslak
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={published}
        onClick={() => onChange(true)}
        className={`${btn} ${published ? 'bg-emerald-600 text-white' : 'text-warm-500 hover:text-charcoal-900'}`}
      >
        <Eye size={13} /> Yayında
      </button>
    </div>
  );
}

function CharCount({ value, max, min = 0 }) {
  const n = (value || '').length;
  const tone = n === 0 ? 'text-warm-400' : n > max ? 'text-rose-600' : n < min ? 'text-amber-600' : 'text-emerald-600';
  return (
    <span className={`tabular-nums font-semibold ${tone}`}>
      {n}/{max}
    </span>
  );
}

const EMPTY_FORM = {
  title: '',
  slug: '',
  subtitle: '',
  excerpt: '',
  content: '',
  cover_image: '',
  category: 'Oyun Dünyası',
  tags: '',
  related_game_id: '',
  author: 'Kuralı Ne?',
  author_avatar: '',
  seo_title: '',
  seo_description: '',
  is_published: false,
  is_featured: false,
  published_at: '',
};

function NewsManager() {
  const confirm = useConfirm();
  const [posts, setPosts] = useState([]);
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [slugManual, setSlugManual] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [converting, setConverting] = useState(false);
  const [coverPreview, setCoverPreview] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [featuredFilter, setFeaturedFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [draftReview, setDraftReview] = useState(null);
  // Form açıldığındaki hali: değişiklik varsa kapatırken sorulur
  const [initialForm, setInitialForm] = useState(EMPTY_FORM);
  const [sort, setSort] = useState({ key: '', dir: 'desc' });
  const [selected, setSelected] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const formRef = useRef(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [newsResult, gamesResult] = await Promise.all([
        supabase
          .from('news_posts')
          .select('*, related_game:games!related_game_id(id, name, slug)')
          .order('created_at', { ascending: false }),
        supabase.from('games').select('id, name, slug').order('name'),
      ]);

      if (newsResult.error) throw newsResult.error;
      setPosts(newsResult.data || []);
      setGames(gamesResult.data || []);
    } catch (error) {
      console.error('Error loading news:', error);
      toast.error('Haberler yüklenirken hata oluştu. Tablo oluşturuldu mu?');
      setPosts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Üst bardaki "Yeni > Haber" ya da Özet'teki kısayol: /admin-panel/news?yeni=1
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get('yeni') !== '1') return;
    setFormData(EMPTY_FORM);
    setInitialForm(EMPTY_FORM);
    setEditingId(null);
    setSlugManual(false);
    setCoverPreview('');
    setDraftReview(null);
    setShowForm(true);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  const resetForm = () => {
    setFormData(EMPTY_FORM);
    setInitialForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(false);
    setSlugManual(false);
    setCoverPreview('');
    setDraftReview(null);
  };

  // AI taslağını forma uygula. Kaynak linki gövdenin sonuna eklenir; haber taslak kalır.
  const applyAiDraft = (draft) => {
    const related = games.find((g) => g.name === draft.relatedGame);
    let sourceLine = '';
    try {
      const url = new URL(draft.source?.url || '');
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        const label = (draft.source.title || url.hostname).replace(/[[\]]/g, '').trim();
        const href = url.toString().replace(/\(/g, '%28').replace(/\)/g, '%29');
        sourceLine = `\n\nKaynak: [${label}](${href})`;
      }
    } catch {
      // link yoksa ya da geçersizse kaynak satırı eklenmez
    }
    setFormData((prev) => ({
      ...prev,
      title: draft.title || prev.title,
      slug: slugManual ? prev.slug : slugify(draft.title || prev.title),
      subtitle: draft.subtitle || prev.subtitle,
      excerpt: draft.excerpt || prev.excerpt,
      content: `${draft.content}${sourceLine}`,
      category: draft.category || prev.category,
      tags: (draft.tags || []).join(', ') || prev.tags,
      related_game_id: related ? String(related.id) : prev.related_game_id,
      seo_title: draft.seoTitle || prev.seo_title,
      seo_description: draft.seoDescription || prev.seo_description,
      is_published: false,
    }));
    setDraftReview({ items: draft.needsVerification || [], sourceUrl: draft.source?.url || '' });
  };

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Dosya boyutu 5MB\'dan küçük olmalıdır');
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast.error('Sadece resim dosyaları yüklenebilir');
      return;
    }

    setUploading(true);
    const slug = formData.slug || slugify(formData.title) || 'haber';
    try {
      const url = await uploadNewsImage(file, slug);
      if (url) {
        setFormData((prev) => ({ ...prev, cover_image: url }));
        setCoverPreview(url);
        toast.success('Kapak görseli yüklendi');
      } else {
        toast.error('Görsel yüklenemedi');
      }
    } catch {
      toast.error('Yükleme hatası');
    } finally {
      setUploading(false);
    }
  };

  const reconvertCover = async () => {
    const url = formData.cover_image;
    if (!needsWebpReupload(url)) return;
    setConverting(true);
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('fetch');
      const blob = await response.blob();
      const file = new File([blob], 'kapak', { type: blob.type || 'image/jpeg' });
      const webp = await toWebpFile(file);
      const slug = formData.slug || slugify(formData.title) || 'haber';
      const uploaded = await uploadNewsImage(webp, slug);
      if (!uploaded) throw new Error('upload');
      setFormData((prev) => ({ ...prev, cover_image: uploaded }));
      setCoverPreview(uploaded);
      toast.success('Webp hazır. Kaydet’e basınca yazılır.');
    } catch {
      toast.error('Çevrilemedi. Bilgisayardan yükle.');
    } finally {
      setConverting(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    setUploading(true);
    try {
      const url = await uploadNewsImage(file, `${formData.slug || 'yazar'}-avatar`);
      if (url) {
        setFormData((prev) => ({ ...prev, author_avatar: url }));
        toast.success('Yazar fotoğrafı yüklendi');
      }
    } finally {
      setUploading(false);
    }
  };

  const handleEdit = (post) => {
    const next = {
      title: post.title || '',
      slug: post.slug || '',
      subtitle: post.subtitle || '',
      excerpt: post.excerpt || '',
      content: post.content || '',
      cover_image: post.cover_image || '',
      category: post.category || 'Oyun Dünyası',
      tags: (post.tags || []).join(', '),
      related_game_id: post.related_game_id ? String(post.related_game_id) : '',
      author: post.author || 'Kuralı Ne?',
      author_avatar: post.author_avatar || '',
      seo_title: post.seo_title || '',
      seo_description: post.seo_description || '',
      is_published: post.is_published ?? false,
      is_featured: post.is_featured ?? false,
      published_at: post.published_at
        ? new Date(post.published_at).toISOString().slice(0, 16)
        : '',
    };
    setFormData(next);
    setInitialForm(next);
    setCoverPreview(post.cover_image || '');
    setEditingId(post.id);
    setSlugManual(true);
    setShowForm(true);
  };

  const handleTitleChange = (title) => {
    setFormData((prev) => ({
      ...prev,
      title,
      slug: slugManual ? prev.slug : slugify(title),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      toast.error('Başlık zorunludur');
      return;
    }
    if (!formData.slug.trim()) {
      toast.error('Slug zorunludur');
      return;
    }
    if (!formData.content.trim()) {
      toast.error('İçerik zorunludur');
      return;
    }

    setSaving(true);
    try {
      const tags = formData.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      let publishedAt = formData.published_at
        ? new Date(formData.published_at).toISOString()
        : null;

      if (formData.is_published && !publishedAt) {
        publishedAt = new Date().toISOString();
      }

      const readTime = calculateReadTimeMinutes(formData.content);

      const payload = {
        title: formData.title.trim(),
        slug: formData.slug.trim(),
        subtitle: formData.subtitle.trim() || null,
        excerpt: formData.excerpt.trim(),
        content: formData.content.trim(),
        cover_image: formData.cover_image.trim() || null,
        category: formData.category,
        tags,
        related_game_id: (() => {
          const id = Number(formData.related_game_id);
          return formData.related_game_id && Number.isFinite(id) && id > 0 ? id : null;
        })(),
        author: formData.author.trim() || 'Kuralı Ne?',
        author_avatar: formData.author_avatar.trim() || null,
        seo_title: formData.seo_title.trim() || null,
        seo_description: formData.seo_description.trim() || null,
        read_time_minutes: readTime,
        is_published: formData.is_published,
        is_featured: formData.is_featured,
        published_at: formData.is_published ? publishedAt : null,
      };

      if (editingId) {
        const { error } = await supabase
          .from('news_posts')
          .update(payload)
          .eq('id', editingId);
        if (error) throw error;
        toast.success('Haber güncellendi');
      } else {
        const { error } = await supabase.from('news_posts').insert([payload]);
        if (error) throw error;
        toast.success('Haber eklendi');
      }
      if (payload.is_published) notifyIndexNow('news', payload.slug);

      resetForm();
      loadData();
    } catch (error) {
      console.error('Save news error:', error);
      const msg = error?.message || '';
      const details = error?.details ? ` (${error.details})` : '';
      if (msg.includes('duplicate') || msg.includes('unique')) {
        toast.error('Bu slug zaten kullanılıyor');
      } else if (msg.includes('column') || msg.includes('schema cache')) {
        toast.error(
          'Veritabanı güncel değil. Supabase SQL Editor\'da fix-news-posts-table.sql dosyasını çalıştırın.',
          { duration: 6000 }
        );
      } else if (msg.includes('foreign key') || msg.includes('related_game_id')) {
        toast.error('İlgili oyun geçersiz — oyun seçimini kaldırıp tekrar deneyin');
      } else {
        toast.error(`Kaydedilemedi: ${msg}${details}`, { duration: 5000 });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (post) => {
    const ok = await confirm({
      title: 'Haberi sil',
      description: `"${post.title}" silinsin mi?`,
      confirmText: 'Sil',
      type: 'danger',
    });
    if (!ok) return;

    try {
      const { error } = await supabase.from('news_posts').delete().eq('id', post.id);
      if (error) throw error;
      toast.success('Haber silindi');
      loadData();
    } catch (error) {
      console.error('Delete news error:', error);
      toast.error('Silinirken hata oluştu');
    }
  };

  const togglePublished = async (post) => {
    try {
      const next = !post.is_published;
      const { error } = await supabase
        .from('news_posts')
        .update({
          is_published: next,
          published_at: next
            ? post.published_at || new Date().toISOString()
            : null,
        })
        .eq('id', post.id);
      if (error) throw error;
      toast.success(next ? 'Haber yayınlandı' : 'Haber taslağa alındı');
      if (next) notifyIndexNow('news', post.slug);
      loadData();
    } catch (_error) {
      toast.error('Durum güncellenemedi');
    }
  };

  const handleDuplicate = async (post) => {
    const ok = await confirm({
      title: 'Haberi kopyala',
      description: `"${post.title}" taslağı olarak kopyalansın mı?`,
      confirmText: 'Kopyala',
    });
    if (!ok) return;

    try {
      const baseSlug = `${post.slug}-kopya`;
      let newSlug = baseSlug;
      let n = 1;
      while (posts.some((p) => p.slug === newSlug)) {
        newSlug = `${baseSlug}-${n}`;
        n += 1;
      }

      const readTime = calculateReadTimeMinutes(post.content || '');

      const { error } = await supabase.from('news_posts').insert([
        {
          title: `${post.title} (Kopya)`,
          slug: newSlug,
          subtitle: post.subtitle,
          excerpt: post.excerpt,
          content: post.content,
          cover_image: post.cover_image,
          category: post.category,
          tags: post.tags || [],
          related_game_id: post.related_game_id,
          author: post.author,
          author_avatar: post.author_avatar,
          seo_title: post.seo_title,
          seo_description: post.seo_description,
          read_time_minutes: readTime,
          is_published: false,
          is_featured: false,
          published_at: null,
          view_count: 0,
        },
      ]);

      if (error) throw error;
      toast.success('Haber kopyalandı (taslak)');
      loadData();
    } catch (err) {
      console.error(err);
      toast.error('Kopyalanamadı');
    }
  };

  const seoById = useMemo(() => new Map(posts.map((p) => [p.id, analyzeNewsSeo(p)])), [posts]);

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');
    return posts.filter((post) => {
      if (statusFilter === 'published' && !post.is_published) return false;
      if (statusFilter === 'draft' && post.is_published) return false;
      if (categoryFilter !== 'all' && post.category !== categoryFilter) return false;
      if (featuredFilter === 'featured' && !post.is_featured) return false;
      if (!q) return true;
      return (
        post.title?.toLocaleLowerCase('tr-TR').includes(q) ||
        post.slug?.toLowerCase().includes(q) ||
        post.category?.toLocaleLowerCase('tr-TR').includes(q) ||
        (post.tags || []).some((t) => String(t).toLocaleLowerCase('tr-TR').includes(q))
      );
    });
  }, [posts, statusFilter, categoryFilter, featuredFilter, search]);

  const sortedPosts = useMemo(() => {
    if (!sort.key) return filteredPosts;
    const value = (p) => {
      if (sort.key === 'date') return new Date(p.published_at || p.created_at).getTime() || 0;
      if (sort.key === 'views') return p.view_count || 0;
      return seoById.get(p.id)?.score ?? 0;
    };
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...filteredPosts].sort((a, b) => (value(a) - value(b)) * dir);
  }, [filteredPosts, sort, seoById]);

  const pager = usePagination(sortedPosts, {
    resetKey: `${search}|${statusFilter}|${categoryFilter}|${featuredFilter}|${sort.key}|${sort.dir}`,
  });

  const counts = useMemo(() => {
    const published = posts.filter((p) => p.is_published).length;
    return { all: posts.length, published, draft: posts.length - published };
  }, [posts]);

  const hasActiveFilters =
    Boolean(search) || statusFilter !== 'all' || categoryFilter !== 'all' || featuredFilter !== 'all' || Boolean(sort.key);

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setFeaturedFilter('all');
    setSort({ key: '', dir: 'desc' });
  };

  // Başlık → azalan → artan → varsayılan sıra
  const handleSort = (key) =>
    setSort((s) => {
      if (s.key !== key) return { key, dir: key === 'seo' ? 'asc' : 'desc' };
      const first = key === 'seo' ? 'asc' : 'desc';
      return s.dir === first ? { key, dir: first === 'asc' ? 'desc' : 'asc' } : { key: '', dir: 'desc' };
    });

  const openNew = () => {
    resetForm();
    setShowForm(true);
  };

  const dirty = showForm && JSON.stringify(formData) !== JSON.stringify(initialForm);

  const closeForm = () => {
    if (dirty && !window.confirm('Kaydedilmemiş değişiklikler kaybolacak. Kapatılsın mı?')) return;
    resetForm();
  };

  const setField = (key) => (e) => setFormData((prev) => ({ ...prev, [key]: e.target.value }));

  // --- Toplu işlemler ---
  const selectedPosts = posts.filter((p) => selected.has(p.id));
  const pageIds = pager.items.map((p) => p.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const someOnPage = pageIds.some((id) => selected.has(id));

  const toggleRow = (id, on) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const togglePage = (on) =>
    setSelected((prev) => {
      const next = new Set(prev);
      pageIds.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });

  const bulkSetPublished = async (next) => {
    const targets = selectedPosts.filter((p) => Boolean(p.is_published) !== next);
    if (!targets.length) {
      toast(next ? 'Seçilenler zaten yayında' : 'Seçilenler zaten taslak');
      return;
    }
    setBulkBusy(true);
    try {
      const results = await Promise.all(
        targets.map((post) =>
          supabase
            .from('news_posts')
            .update({
              is_published: next,
              published_at: next ? post.published_at || new Date().toISOString() : null,
            })
            .eq('id', post.id)
        )
      );
      const failed = results.filter((r) => r.error).length;
      if (next) targets.forEach((p, i) => !results[i].error && notifyIndexNow('news', p.slug));
      if (failed) toast.error(`${failed} haber güncellenemedi`);
      else toast.success(next ? `${targets.length} haber yayınlandı` : `${targets.length} haber taslağa alındı`);
      setSelected(new Set());
      loadData();
    } finally {
      setBulkBusy(false);
    }
  };

  const bulkDelete = async () => {
    const ok = await confirm({
      title: 'Haberleri sil',
      description: `${selectedPosts.length} haber kalıcı olarak silinsin mi?`,
      confirmText: 'Sil',
      type: 'danger',
    });
    if (!ok) return;
    setBulkBusy(true);
    try {
      const { error } = await supabase
        .from('news_posts')
        .delete()
        .in('id', selectedPosts.map((p) => p.id));
      if (error) throw error;
      toast.success(`${selectedPosts.length} haber silindi`);
      setSelected(new Set());
      loadData();
    } catch (error) {
      console.error('Bulk delete news error:', error);
      toast.error('Silinirken hata oluştu');
    } finally {
      setBulkBusy(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="animate-spin text-orange-500" size={24} />
      </div>
    );
  }

  const isPublished = formData.is_published;
  const setPublished = (value) => setFormData((prev) => ({ ...prev, is_published: value }));
  const saveLabel = isPublished ? (editingId ? 'Kaydet' : 'Yayınla') : 'Taslak olarak kaydet';
  const coverSrc = coverPreview || formData.cover_image;
  const stockCover = isUnsplashUrl(formData.cover_image) || isSharedPexelsUrl(formData.cover_image);

  return (
    <div className="space-y-3">
      <AdminToolbar
        search={
          <AdminSearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Başlık, adres, kategori veya etiket ara…"
          />
        }
        filters={
          <>
            <AdminTabs
              value={statusFilter}
              onChange={setStatusFilter}
              tabs={[
                { id: 'all', label: 'Tümü', count: counts.all },
                { id: 'published', label: 'Yayında', count: counts.published },
                { id: 'draft', label: 'Taslak', count: counts.draft },
              ]}
            />
            <AdminFilterSelect
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Kategori filtresi"
            >
              <option value="all">Tüm kategoriler</option>
              {NEWS_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </AdminFilterSelect>
            <AdminFilterSelect
              value={featuredFilter}
              onChange={(e) => setFeaturedFilter(e.target.value)}
              aria-label="Öne çıkan filtresi"
            >
              <option value="all">Vitrin: hepsi</option>
              <option value="featured">Yalnız öne çıkan</option>
            </AdminFilterSelect>
          </>
        }
        onClear={clearFilters}
        hasActiveFilters={hasActiveFilters}
        resultCount={hasActiveFilters ? filteredPosts.length : null}
        actions={
          <Button type="button" variant="primary" size="md" iconLeft={Plus} onClick={openNew}>
            Yeni haber
          </Button>
        }
      />

      {posts.length === 0 ? (
        <AdminEmpty
          icon={Newspaper}
          title="Henüz haber yok"
          description="İlk haberi ekleyerek başlayın. Liste boş kalıyorsa news_posts tablosunun kurulu olduğundan emin olun."
          action={
            <Button type="button" variant="primary" size="sm" iconLeft={Plus} onClick={openNew}>
              Yeni haber
            </Button>
          }
        />
      ) : (
        <AdminTableWrap footer={<AdminPagination {...pager} />}>
          <table className="sm:min-w-[640px]">
            <thead>
              <tr>
                <th className="w-9 !pr-0">
                  <input
                    type="checkbox"
                    checked={allOnPage}
                    ref={(el) => {
                      if (el) el.indeterminate = someOnPage && !allOnPage;
                    }}
                    onChange={(e) => togglePage(e.target.checked)}
                    className={CHECKBOX}
                    aria-label="Bu sayfadakileri seç"
                    title="Bu sayfadakileri seç"
                  />
                </th>
                <th>Haber</th>
                <th className="hidden lg:table-cell">Kategori</th>
                <th>Durum</th>
                <th className="hidden sm:table-cell">
                  <SortHeader column="seo" sort={sort} onSort={handleSort}>
                    SEO
                  </SortHeader>
                </th>
                <th className="hidden text-right md:table-cell">
                  <SortHeader column="views" align="right" sort={sort} onSort={handleSort}>
                    Okunma
                  </SortHeader>
                </th>
                <th className="hidden md:table-cell">
                  <SortHeader column="date" sort={sort} onSort={handleSort}>
                    Tarih
                  </SortHeader>
                </th>
                <th className="text-right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {pager.items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="!py-10 text-center">
                    <p className="text-[13px] font-semibold text-charcoal-900">Filtreye uygun haber yok</p>
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="mt-1 text-xs font-semibold text-orange-600 hover:underline"
                    >
                      Filtreleri temizle
                    </button>
                  </td>
                </tr>
              ) : (
                pager.items.map((post) => {
                  const seo = seoById.get(post.id) || analyzeNewsSeo(post);
                  const isSelected = selected.has(post.id);
                  const date = formatDate(post.published_at || post.created_at);
                  return (
                    <tr key={post.id} data-selected={isSelected}>
                      <td className="!pr-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => toggleRow(post.id, e.target.checked)}
                          className={CHECKBOX}
                          aria-label={`${post.title} seç`}
                        />
                      </td>
                      <td className="w-full max-w-0">
                        <div className="flex min-w-0 items-center gap-2.5">
                          {post.cover_image ? (
                            <img
                              src={post.cover_image}
                              alt=""
                              width="48"
                              height="32"
                              loading="lazy"
                              className="h-8 w-12 shrink-0 rounded-md bg-warm-100 object-cover ring-1 ring-black/5"
                            />
                          ) : (
                            <span className="grid h-8 w-12 shrink-0 place-items-center rounded-md bg-warm-100 text-warm-400">
                              <ImageIcon size={14} />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex min-w-0 items-center gap-1.5">
                              {post.is_featured && (
                                <Star size={12} className="shrink-0 fill-amber-400 text-amber-400" aria-label="Öne çıkan" />
                              )}
                              <button
                                type="button"
                                onClick={() => handleEdit(post)}
                                className="min-w-0 truncate text-left font-semibold text-charcoal-900 hover:text-orange-600"
                                title={post.title}
                              >
                                {post.title}
                              </button>
                            </div>
                            <p className="truncate text-xs text-warm-500" title={`/haberler/${post.slug}`}>
                              <span className="md:hidden">{date} · </span>/haberler/{post.slug}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="hidden whitespace-nowrap lg:table-cell">
                        <AdminBadge>{post.category || '—'}</AdminBadge>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => togglePublished(post)}
                          title={post.is_published ? 'Tıkla: taslağa al' : 'Tıkla: yayınla'}
                          className="rounded-md transition-opacity hover:opacity-75"
                        >
                          {post.is_published ? (
                            <AdminBadge tone="green" dot>
                              Yayında
                            </AdminBadge>
                          ) : (
                            <AdminBadge tone="gray" dot>
                              Taslak
                            </AdminBadge>
                          )}
                        </button>
                      </td>
                      <td className="hidden sm:table-cell">
                        <span title={seo.issues.concat(seo.suggestions).join(' · ') || 'SEO iyi'}>
                          <AdminBadge tone={seoTone(seo.score)} className="tabular-nums">
                            {seo.score}
                          </AdminBadge>
                        </span>
                      </td>
                      <td className="hidden text-right tabular-nums text-warm-600 md:table-cell">
                        {(post.view_count ?? 0).toLocaleString('tr-TR')}
                      </td>
                      <td className="hidden whitespace-nowrap text-warm-500 md:table-cell">{date}</td>
                      <td>
                        <div className="flex justify-end gap-0.5">
                          <span className="hidden sm:contents">
                            {post.is_published ? (
                              <AdminIconButton icon={ExternalLink} label="Sitede aç" to={`/haberler/${post.slug}`} />
                            ) : (
                              <AdminIconButton icon={ExternalLink} label="Yayında değil" disabled />
                            )}
                            <AdminIconButton icon={Copy} label="Taslak olarak kopyala" onClick={() => handleDuplicate(post)} />
                          </span>
                          <AdminIconButton icon={Pencil} label="Düzenle" tone="brand" onClick={() => handleEdit(post)} />
                          <AdminIconButton icon={Trash2} label="Sil" tone="danger" onClick={() => handleDelete(post)} />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </AdminTableWrap>
      )}

      <AdminBulkBar count={selected.size} onClear={() => setSelected(new Set())}>
        <AdminBulkButton icon={Eye} onClick={() => bulkSetPublished(true)} disabled={bulkBusy}>
          Yayınla
        </AdminBulkButton>
        <AdminBulkButton icon={EyeOff} onClick={() => bulkSetPublished(false)} disabled={bulkBusy}>
          Taslağa al
        </AdminBulkButton>
        <AdminBulkButton icon={Trash2} tone="danger" onClick={bulkDelete} disabled={bulkBusy}>
          Sil
        </AdminBulkButton>
      </AdminBulkBar>

      <Modal
        open={showForm}
        onClose={resetForm}
        title={editingId ? 'Haberi düzenle' : 'Yeni haber'}
        description={
          editingId
            ? `/haberler/${formData.slug}`
            : 'Alanları doldur; taslak olarak kaydet ya da hemen yayınla.'
        }
        icon={Newspaper}
        size="full"
        closeOnOverlay={false}
        dirty={dirty}
        onSubmit={() => {
          if (!saving) formRef.current?.requestSubmit();
        }}
        footerStart={
          <div className="hidden min-w-0 items-center gap-2.5 sm:flex">
            <StatusSwitch published={isPublished} onChange={setPublished} />
            <span className="hidden truncate md:inline">
              {isPublished ? 'Kaydedince sitede görünür.' : 'Yalnız panelde görünür.'}
              <span className="hidden lg:inline"> Ctrl/⌘ + Enter ile kaydet.</span>
            </span>
          </div>
        }
        footer={
          <div className="flex items-center gap-2">
            <div className="mr-auto sm:hidden">
              <StatusSwitch published={isPublished} onChange={setPublished} />
            </div>
            <Button type="button" variant="secondary" size="md" onClick={closeForm}>
              İptal
            </Button>
            <Button type="submit" form="news-form" variant="primary" size="md" iconLeft={Save} loading={saving}>
              <span className="sm:hidden">Kaydet</span>
              <span className="hidden sm:inline">{saveLabel}</span>
            </Button>
          </div>
        }
      >
        <form id="news-form" ref={formRef} onSubmit={handleSubmit}>
          <AdminFormSection>
            <NewsDraftAssistant
              key={editingId || 'new'}
              games={games}
              hasContent={Boolean(formData.title.trim() || formData.content.trim())}
              onDraft={applyAiDraft}
            />
            {draftReview && (
              <NewsDraftChecklist
                items={draftReview.items}
                sourceUrl={draftReview.sourceUrl}
                onDismiss={() => setDraftReview(null)}
              />
            )}
          </AdminFormSection>

          <AdminFormSection title="Başlık ve adres" description="Listede, kartlarda ve arama sonuçlarında görünen metinler.">
            <AdminField label="Başlık" required>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                className={`${adminInput} font-semibold`}
                placeholder="GTA 6 ne zaman çıkacak? Fiyat ve çıkış tarihi"
              />
            </AdminField>

            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label htmlFor="news-slug" className="text-xs font-semibold text-warm-700">
                    Adres (slug)<span className="ml-0.5 text-orange-600">*</span>
                  </label>
                  {slugManual && formData.title.trim() && formData.slug !== slugify(formData.title) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSlugManual(false);
                        setFormData((prev) => ({ ...prev, slug: slugify(prev.title) }));
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:underline"
                    >
                      <RefreshCw size={11} /> Başlıktan oluştur
                    </button>
                  )}
                </div>
                <div className="flex">
                  <span className="inline-flex shrink-0 items-center rounded-l-lg border border-r-0 border-warm-200 bg-warm-50 px-2.5 text-xs text-warm-500">
                    /haberler/
                  </span>
                  <input
                    id="news-slug"
                    type="text"
                    value={formData.slug}
                    onChange={(e) => {
                      setSlugManual(true);
                      setFormData((prev) => ({ ...prev, slug: e.target.value }));
                    }}
                    className={`${adminInput} min-w-0 rounded-l-none font-mono text-xs`}
                  />
                </div>
                <span className="mt-1 block text-xs text-warm-500">
                  {slugManual ? 'Elle düzenlendi. Yayındaki haberin adresini değiştirmek eski linkleri bozar.' : 'Başlıktan otomatik oluşur.'}
                </span>
              </div>

              <AdminField label="Kategori">
                <select value={formData.category} onChange={setField('category')} className={adminInput}>
                  {NEWS_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </AdminField>
            </div>

            <AdminField label="Alt başlık (spot)" hint="Manşette başlığın altında görünen kısa vurgu cümlesi.">
              <input
                type="text"
                value={formData.subtitle}
                onChange={setField('subtitle')}
                className={adminInput}
                placeholder="Örn. Rockstar yeni fragmanla tarihi doğruladı"
              />
            </AdminField>

            <AdminField label="Özet" hint="Haber kartlarında ve SEO açıklaması boşsa arama sonuçlarında görünür.">
              <textarea
                value={formData.excerpt}
                onChange={setField('excerpt')}
                rows={2}
                className={adminInput}
                placeholder="Haberi iki cümlede anlat"
              />
            </AdminField>
          </AdminFormSection>

          <AdminFormSection>
            <NewsContentEditor
              value={formData.content}
              onChange={(content) => setFormData((prev) => ({ ...prev, content }))}
              newsSlug={formData.slug || slugify(formData.title) || 'haber'}
            />
          </AdminFormSection>

          <AdminFormSection title="Kapak görseli" description="Kartlarda, sosyal paylaşımlarda ve haberin başında görünür.">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-lg border border-warm-200 bg-warm-50 sm:w-60">
                {coverSrc ? (
                  <>
                    <img
                      src={coverSrc}
                      alt="Kapak önizleme"
                      width="320"
                      height="180"
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const url = formData.cover_image;
                        setFormData((prev) => ({ ...prev, cover_image: '' }));
                        setCoverPreview('');
                        if (url?.includes('supabase')) await deleteGameImage(url);
                      }}
                      className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-md bg-white/90 text-rose-600 shadow-sm ring-1 ring-black/5 hover:bg-white"
                      aria-label="Görseli kaldır"
                      title="Görseli kaldır"
                    >
                      <X size={14} />
                    </button>
                  </>
                ) : (
                  <div className="grid h-full w-full place-items-center text-center text-warm-400">
                    <div>
                      <ImageIcon size={22} className="mx-auto" />
                      <span className="mt-1 block text-xs">Kapak yok</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2.5">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-dashed border-warm-300 bg-white px-3 py-2.5 transition-colors hover:border-orange-400 hover:bg-orange-50/40">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-warm-100 text-warm-600">
                    {uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold text-charcoal-900">
                      {uploading ? 'Yükleniyor…' : 'Bilgisayardan yükle'}
                    </span>
                    <span className="block text-xs text-warm-500">Resim dosyası, en fazla 5 MB</span>
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploading}
                    onChange={handleCoverUpload}
                  />
                </label>

                <AdminField label="ya da görsel adresi (URL)">
                  <input
                    type="url"
                    value={formData.cover_image}
                    onChange={(e) => {
                      setFormData((prev) => ({ ...prev, cover_image: e.target.value }));
                      setCoverPreview(e.target.value);
                    }}
                    className={adminInput}
                    placeholder="https://…"
                  />
                </AdminField>

                {stockCover && (
                  <p className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-2 text-xs font-semibold text-rose-700">
                    <AlertTriangle size={13} className="mt-px shrink-0" />
                    Bu kapak stok ya da ortak fotoğraf. Kendi görselini yükle.
                  </p>
                )}
                {needsWebpReupload(formData.cover_image) && (
                  <button
                    type="button"
                    onClick={reconvertCover}
                    disabled={converting || uploading}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                  >
                    {converting ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                    {converting ? 'Çevriliyor…' : 'Yeniden yükle ve webp’e çevir'}
                  </button>
                )}
              </div>
            </div>
          </AdminFormSection>

          <AdminFormSection title="Yayın ayarları" description="Durum (taslak / yayında) alttaki çubuktan seçilir.">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <AdminField label="Yayın tarihi" hint="Boşsa yayınlandığı an kullanılır.">
                <input
                  type="datetime-local"
                  value={formData.published_at}
                  onChange={setField('published_at')}
                  className={adminInput}
                />
              </AdminField>

              <AdminField label="İlgili oyun" hint="Haber, oyunun sayfasında da listelenir.">
                <select value={formData.related_game_id} onChange={setField('related_game_id')} className={adminInput}>
                  <option value="">Seçilmedi</option>
                  {games.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </AdminField>

              <AdminField label="Etiketler" hint="Virgülle ayır.">
                <input
                  type="text"
                  value={formData.tags}
                  onChange={setField('tags')}
                  className={adminInput}
                  placeholder="GTA 6, Rockstar, çıkış tarihi"
                />
              </AdminField>

              <AdminField label="Yazar">
                <input type="text" value={formData.author} onChange={setField('author')} className={adminInput} />
              </AdminField>

              <div>
                <span className="mb-1 block text-xs font-semibold text-warm-700">Yazar fotoğrafı</span>
                <div className="flex items-center gap-2">
                  {formData.author_avatar ? (
                    <img
                      loading="lazy"
                      width="36"
                      height="36"
                      src={formData.author_avatar}
                      alt=""
                      className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-black/5"
                    />
                  ) : (
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-warm-100 text-warm-400">
                      <ImageIcon size={15} />
                    </span>
                  )}
                  <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-warm-200 bg-white px-3 text-[13px] font-semibold text-warm-700 hover:border-warm-300 hover:bg-warm-50">
                    <Upload size={14} />
                    {formData.author_avatar ? 'Değiştir' : 'Yükle'}
                    <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                  </label>
                </div>
              </div>

              <div>
                <span className="mb-1 block text-xs font-semibold text-warm-700">Vitrin</span>
                <label
                  className={`flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-[13px] font-semibold transition-colors ${
                    formData.is_featured
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-warm-200 bg-white text-warm-700 hover:border-warm-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={formData.is_featured}
                    onChange={(e) => setFormData((prev) => ({ ...prev, is_featured: e.target.checked }))}
                    className={CHECKBOX}
                  />
                  <Star size={14} className={formData.is_featured ? 'fill-amber-400 text-amber-400' : 'text-warm-400'} />
                  Öne çıkan haber
                </label>
              </div>
            </div>
          </AdminFormSection>

          <AdminFormSection title="SEO" description="Boş bırakılırsa başlık ve özet kullanılır.">
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-3">
                <AdminField
                  label={
                    <span className="flex items-center justify-between gap-2">
                      SEO başlığı <CharCount value={formData.seo_title} max={60} min={30} />
                    </span>
                  }
                  hint="İdeal 30–60 karakter."
                >
                  <input
                    type="text"
                    value={formData.seo_title}
                    onChange={setField('seo_title')}
                    className={adminInput}
                    placeholder={formData.title || 'Boşsa haber başlığı kullanılır'}
                  />
                </AdminField>
                <AdminField
                  label={
                    <span className="flex items-center justify-between gap-2">
                      SEO açıklaması <CharCount value={formData.seo_description} max={160} min={70} />
                    </span>
                  }
                  hint="İdeal 70–160 karakter."
                >
                  <textarea
                    value={formData.seo_description}
                    onChange={setField('seo_description')}
                    rows={3}
                    className={adminInput}
                    placeholder="Google sonuçlarında görünen açıklama"
                  />
                </AdminField>
              </div>
              <NewsSeoPreview post={formData} />
            </div>
          </AdminFormSection>
        </form>
      </Modal>
    </div>
  );
}

export default NewsManager;
