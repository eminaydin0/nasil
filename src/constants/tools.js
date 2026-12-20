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
    job: 'Kartlar hazır, sayıyı çek, çinko de',
    description: 'Yazıcısız online tombala: kart dağıtımı, sayı çekme, çinko takibi ve telefondan telefona oda.',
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
    job: 'Harfi çek, cevapları telefondan yazın',
    description: 'Arkadaşlarınla online oyna: 12 kişiye kadar telefondan cevap, otomatik puan, gecenin cevabı ve yazdırılabilir kâğıt.',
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
    job: 'Kartı gör, anlat, puanı kap',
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
    job: 'Cezayı yaz, skoru gruba at',
    description: 'Yüzbir için hazır ceza düğmeleri, otomatik toplam ve WhatsApp’tan skor paylaşma.',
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
    job: 'Bitene dokun, puan kendi düşsün',
    description: 'Düşmeli okeyde eli bitirene dokunun, diğerlerinden 2 ya da 4 puan düşsün.',
    icon: Trophy,
    link: '/araclar/okey-sayaci',
    color: 'red',
    category: 'scoreboard',
    photo: '/media/tools/okey-sayaci.jpg?v=2',
  },
  {
    id: 'batak-yazboz',
    title: 'Batak & King Yazboz',
    job: 'Eli yaz, toplam kendi gelsin',
    description: 'İhaleli batak veya king için el el yazboz. Toplam ve sıralama otomatik.',
    icon: PencilLine,
    link: '/araclar/batak-yazboz',
    color: 'amber',
    category: 'scoreboard',
    photo: '/media/tools/batak-yazboz.jpg?v=2',
  },
  {
    id: 'takim-olusturucu',
    title: 'Takım Oluşturucu',
    job: 'İsimleri yaz, takımlar karışsın',
    description: 'İsimleri yazın, takımlar rastgele ve eşit dağılsın; sonucu gruba atın.',
    icon: Users,
    link: '/araclar/takim-olusturucu',
    color: 'rose',
    category: 'team',
    photo: '/media/tools/takim-olusturucu.jpg?v=2',
  },
  {
    id: 'halisaha-takim-olusturucu',
    title: 'Halısaha Takım Oluşturucu',
    job: 'Dizilişi kur, gruba at',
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
    job: 'Seçenekleri yaz, çevir',
    description: 'Hazır listeler ya da kendi seçenekleriniz; çevirin, karar çıksın.',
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
    job: 'Torbadan isim çek',
    description: 'İsimleri ekleyin, kurayı çekin; çıkanı listeden düşürün, sonucu paylaşın.',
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
    job: 'Masaya dokun, zar yuvarlansın',
    description: 'Bir ile altı arası zar, toplam ve son atışlar.',
    icon: Dices,
    link: '/araclar/zar-at',
    color: 'sky',
    category: 'utility',
    photo: '/media/tools/zar-at.jpg?v=2',
  },
  {
    id: 'skor-tablosu',
    title: 'Basit Skor Tablosu',
    job: 'Her oyuna uyan puan tablosu',
    description: 'Her oyuna uyan skor tablosu: artı eksiyle ya da tur tur puan yazın.',
    icon: Trophy,
    link: '/araclar/skor-tablosu',
    color: 'indigo',
    category: 'utility',
    photo: '/media/tools/skor-tablosu.jpg?v=2',
  },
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

/** Aynı masada birlikte kullanılan araçlar. */
const RELATED = {
  tombala: ['isim-sehir-hayvan', 'sessiz-sinema', 'kura-cek', 'karar-carki'],
  'isim-sehir-hayvan': ['tombala', 'sessiz-sinema', 'takim-olusturucu', 'karar-carki'],
  'sessiz-sinema': ['takim-olusturucu', 'isim-sehir-hayvan', 'tombala', 'karar-carki'],
  '101-yazboz': ['okey-sayaci', 'batak-yazboz', 'zar-at', 'kura-cek'],
  'okey-sayaci': ['101-yazboz', 'batak-yazboz', 'zar-at', 'kura-cek'],
  'batak-yazboz': ['101-yazboz', 'okey-sayaci', 'skor-tablosu', 'kura-cek'],
  'takim-olusturucu': ['halisaha-takim-olusturucu', 'skor-tablosu', 'sessiz-sinema', 'kura-cek'],
  'halisaha-takim-olusturucu': ['takim-olusturucu', 'skor-tablosu', 'kura-cek', 'karar-carki'],
  'karar-carki': ['kura-cek', 'zar-at', 'takim-olusturucu', 'sessiz-sinema'],
  'kura-cek': ['karar-carki', 'takim-olusturucu', 'zar-at', 'tombala'],
  'zar-at': ['skor-tablosu', 'karar-carki', 'kura-cek', '101-yazboz'],
  'skor-tablosu': ['takim-olusturucu', 'batak-yazboz', '101-yazboz', 'zar-at'],
};

export function getRelatedTools(currentLink) {
  const current = SITE_TOOLS.find((tool) => tool.link === currentLink);
  return (RELATED[current?.id] || []).map((id) => SITE_TOOLS.find((tool) => tool.id === id));
}

/**
 * Araç fotoğrafının küçültülmüş WebP kopyası (scripts/make-tool-thumbs.mjs üretir).
 * sm: 400px (küçük kartlar), md: 960px (öne çıkan / araçlar sayfası).
 */
export function toolPhoto(photo, size = 'sm') {
  if (!photo) return photo;
  return photo.replace(/\.(jpe?g|png)(\?.*)?$/i, `-${size}.webp$2`);
}
