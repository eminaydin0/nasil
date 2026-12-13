import {
  Dices,
  Trophy,
  PencilLine,
  Users,
  Grid3X3,
  CircleDot,
  Shuffle,
  Ticket,
  MapPinned,
  Clapperboard,
} from 'lucide-react';

export const TOOL_CATEGORY_LABELS = {
  scoreboard: 'Yazboz & Sayaç',
  team: 'Takım Kurma',
  utility: 'Yardımcı Araçlar',
  party: 'Parti & Yılbaşı',
};

export const SITE_TOOLS = [
  {
    id: 'tombala',
    title: 'Tombala',
    description: 'Online tombala torbası, yazdırılabilir tombala kartı ve telefonda dijital kart.',
    icon: Ticket,
    link: '/araclar/tombala',
    badge: 'Yılbaşı',
    color: 'red',
    category: 'party',
    photo: '/media/tools/tombala.jpg?v=2',
  },
  {
    id: 'isim-sehir-hayvan',
    title: 'İsim Şehir Hayvan',
    description: 'Rastgele harf, geri sayım, puan tablosu ve yazdırılabilir oyun kâğıdı.',
    icon: MapPinned,
    link: '/araclar/isim-sehir-hayvan',
    badge: 'Yeni',
    color: 'amber',
    category: 'party',
    photo: '/media/tools/isim-sehir-hayvan.jpg?v=2',
  },
  {
    id: 'sessiz-sinema',
    title: 'Sessiz Sinema Kelime Üretici',
    description: 'Film, dizi, kitap ve şarkı kartları; süre ve takım puanı tek ekranda.',
    icon: Clapperboard,
    link: '/araclar/sessiz-sinema',
    badge: 'Yeni',
    color: 'violet',
    category: 'party',
    photo: '/media/tools/sessiz-sinema.jpg?v=2',
  },
  {
    id: '101-yazboz',
    title: '101 Okey Yazboz',
    description: 'Yüzbir oyunu için ceza puanları, el geçmişi ve otomatik toplamlar.',
    icon: Grid3X3,
    link: '/araclar/101-yazboz',
    badge: 'Yeni',
    color: 'orange',
    category: 'scoreboard',
    photo: '/media/tools/101-yazboz.jpg?v=2',
  },
  {
    id: 'okey-sayaci',
    title: 'Okey Puan Sayacı',
    description: 'Düşmeli okeyde ceza puanlarını kaybetmeyin. Normal ve okey çift bitiş seçenekleri.',
    icon: Trophy,
    link: '/araclar/okey-sayaci',
    color: 'red',
    category: 'scoreboard',
    photo: '/media/tools/okey-sayaci.jpg?v=2',
  },
  {
    id: 'batak-yazboz',
    title: 'Batak & King Yazboz',
    description: 'İhaleli batak veya king için tur bazlı yazboz. Toplamlar otomatik hesaplanır.',
    icon: PencilLine,
    link: '/araclar/batak-yazboz',
    color: 'amber',
    category: 'scoreboard',
    photo: '/media/tools/batak-yazboz.jpg?v=2',
  },
  {
    id: 'takim-olusturucu',
    title: 'Takım Oluşturucu',
    description: 'İsimleri yazın — takımlar adil şekilde rastgele dağılsın.',
    icon: Users,
    link: '/araclar/takim-olusturucu',
    color: 'rose',
    category: 'team',
    photo: '/media/tools/takim-olusturucu.jpg?v=2',
  },
  {
    id: 'halisaha-takim-olusturucu',
    title: 'Halısaha Takım Oluşturucu',
    description: '5v5–11v11 hazır taktiklerle diziliş kurun, PNG indirin.',
    icon: Users,
    link: '/araclar/halisaha-takim-olusturucu',
    badge: 'Popüler',
    color: 'emerald',
    category: 'team',
    featured: true,
    photo: '/media/tools/halisaha.jpg?v=2',
  },
  {
    id: 'karar-carki',
    title: 'Karar Çarkı',
    description: 'Seçenekleri yaz, çevir — kura ve karar için renkli şans çarkı.',
    icon: CircleDot,
    link: '/araclar/karar-carki',
    badge: 'Yeni',
    color: 'violet',
    category: 'utility',
    photo: '/media/tools/karar-carki.jpg?v=2',
  },
  {
    id: 'kura-cek',
    title: 'Kura Çekme',
    description: 'İsimleri ekle, kutudan rastgele kazananı seç.',
    icon: Shuffle,
    link: '/araclar/kura-cek',
    badge: 'Yeni',
    color: 'fuchsia',
    category: 'utility',
    photo: '/media/tools/kura.jpg?v=2',
  },
  {
    id: 'zar-at',
    title: 'Zar At',
    description: 'Tek veya çift zar, animasyonlu atışlar ve sonuç geçmişi.',
    icon: Dices,
    link: '/araclar/zar-at',
    color: 'sky',
    category: 'utility',
    photo: '/media/tools/zar-at.jpg?v=2',
  },
  {
    id: 'skor-tablosu',
    title: 'Basit Skor Tablosu',
    description: 'Her oyuna uyumlu nötr tablo; isimleri düzenleyin, sıralama güncellensin.',
    icon: Trophy,
    link: '/araclar/skor-tablosu',
    color: 'indigo',
    category: 'utility',
    photo: '/media/tools/skor-tablosu.jpg?v=2',
  },
];

export const TOOL_FEATURES = [
  { label: 'Tamamen ücretsiz' },
  { label: 'Kayıt gerektirmez' },
  { label: 'Mobil uyumlu' },
  { label: 'Anında açılır' },
];

export const TOOL_HIGHLIGHTS = [
  { label: '12 araç', sub: 'Masa başı ihtiyaçları' },
  { label: 'Ücretsiz', sub: 'Reklamsız kullanım' },
  { label: 'Mobil', sub: 'Telefonda da rahat' },
  { label: 'Hızlı', sub: 'Kurulum yok' },
];

export function groupToolsByCategory(tools = SITE_TOOLS) {
  const order = ['party', 'scoreboard', 'team', 'utility'];
  return order
    .map((key) => ({
      key,
      label: TOOL_CATEGORY_LABELS[key],
      items: tools.filter((t) => t.category === key),
    }))
    .filter((g) => g.items.length > 0);
}

export function getFeaturedTool(tools = SITE_TOOLS) {
  return tools.find((t) => t.featured) || null;
}

export function getHomeTools(tools = SITE_TOOLS) {
  const ids = [
    'tombala',
    'isim-sehir-hayvan',
    'sessiz-sinema',
    'halisaha-takim-olusturucu',
    '101-yazboz',
    'okey-sayaci',
  ];
  return ids.map((id) => tools.find((t) => t.id === id)).filter(Boolean);
}

export function getRelatedTools(currentLink, limit = 4) {
  return SITE_TOOLS.filter((t) => t.link !== currentLink).slice(0, limit);
}

/**
 * Araç fotoğrafının küçültülmüş WebP kopyası (scripts/make-tool-thumbs.mjs üretir).
 * sm: 400px (küçük kartlar), md: 960px (öne çıkan / araçlar sayfası).
 */
export function toolPhoto(photo, size = 'sm') {
  if (!photo) return photo;
  return photo.replace(/\.(jpe?g|png)(\?.*)?$/i, `-${size}.webp$2`);
}
