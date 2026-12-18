import {
  LayoutDashboard,
  Gamepad2,
  MessageCircle,
  TrendingUp,
  Images,
  Sparkles,
  FolderTree,
  FileText,
  Newspaper,
  Mail,
  Users,
  Gift,
  Tag,
  Smile,
  BookOpenCheck,
  Plus,
  ExternalLink,
  ListChecks,
} from 'lucide-react';

/**
 * Yönetim menüsü tek yerde: yan menü, üst bar ve hızlı arama (Ctrl+K) bunu kullanır.
 * Gruplar "ne yapmak istiyorum" sorusuna göre: gelen işler, içerik, ana sayfa vitrini.
 */
export const NAV_GROUPS = [
  {
    label: 'Genel',
    items: [
      { id: 'dashboard', label: 'Özet', icon: LayoutDashboard, hint: 'Bekleyen işler ve genel durum' },
      { id: 'analytics', label: 'Analitik', icon: TrendingUp, hint: 'Ziyaret ve etkileşim grafikleri' },
    ],
  },
  {
    label: 'Gelen Kutusu',
    items: [
      { id: 'contact', label: 'Mesajlar', icon: Mail, hint: 'İletişim formundan gelenler', keywords: 'iletişim mail' },
      { id: 'comments', label: 'Oyun Yorumları', icon: MessageCircle, hint: 'Oyun sayfalarındaki yorumlar' },
      { id: 'news-engagement', label: 'Haber Yorumları', icon: Smile, hint: 'Haberlere gelen yorumlar' },
    ],
  },
  {
    label: 'İçerik',
    items: [
      { id: 'games', label: 'Oyunlar', icon: Gamepad2, hint: 'Oyun ekle, düzenle, sil' },
      { id: 'news', label: 'Haberler', icon: Newspaper, hint: 'Haber yaz, yayınla' },
      { id: 'categories', label: 'Kategoriler', icon: FolderTree, hint: 'Oyun kategorileri' },
      { id: 'words', label: 'Kelimeler', icon: BookOpenCheck, hint: 'İsim Şehir sözlüğü ve öneriler', keywords: 'isim şehir sözlük kelime yönetimi' },
    ],
  },
  {
    label: 'Ana Sayfa',
    items: [
      { id: 'carousel', label: 'Manşet Slaytları', icon: Images, hint: 'Ana sayfadaki büyük slayt', keywords: 'hero carousel' },
      { id: 'gameoftheday', label: 'Günün Oyunu', icon: Sparkles, hint: 'Öne çıkan günlük oyun' },
      { id: 'free-games', label: 'Ücretsiz Oyunlar', icon: Gift, hint: 'Epic / Steam ücretsizleri' },
      { id: 'deals', label: 'İndirimler', icon: Tag, hint: 'Oyun indirimleri' },
      { id: 'content', label: 'Site Metinleri', icon: FileText, hint: 'Hakkında, SSS gibi sabit metinler', keywords: 'site içeriği' },
    ],
  },
  {
    label: 'Yönetim',
    items: [{ id: 'users', label: 'Kullanıcılar', icon: Users, hint: 'Üyeler ve yetkiler' }],
  },
];

export const ADMIN_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

/** Üst bardaki "Yeni" menüsü ve hızlı aramadaki eylemler. */
export const QUICK_ACTIONS = [
  { id: 'new-game', label: 'Yeni oyun ekle', icon: Plus, keywords: 'oyun ekle' },
  { id: 'new-news', label: 'Yeni haber yaz', icon: Plus, keywords: 'haber ekle' },
  { id: 'add-words', label: 'Sözlüğe kelime ekle', icon: Plus, keywords: 'isim şehir kelime' },
  { id: 'pending-words', label: 'Onay bekleyen kelimeler', icon: ListChecks, keywords: 'öneri onay' },
  { id: 'open-site', label: 'Siteyi yeni sekmede aç', icon: ExternalLink, keywords: 'site' },
];

/** Bekleyen işler: üst bardaki zil ve Özet sayfası aynı listeyi gösterir. */
export function pendingItems(pending = {}) {
  return [
    { key: 'contact', label: 'Okunmamış mesaj', icon: Mail, count: pending.contact || 0, target: 'contact' },
    { key: 'news', label: 'Yeni haber yorumu', hint: 'Son 7 gün', icon: Smile, count: pending.newsComments || 0, target: 'news-engagement' },
    {
      key: 'words',
      label: 'Onay bekleyen kelime',
      icon: BookOpenCheck,
      count: pending.words || 0,
      // Kelime girişi yoksa sayı bilinmez; "bekleyen yok" demeyelim
      unknown: pending.words == null,
      target: 'words?gorunum=pending',
    },
  ];
}

/** Türkçe harfleri yok sayan küçük harf: "İletişim" ~ "iletisim". */
export function foldSearch(text) {
  return String(text || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}
