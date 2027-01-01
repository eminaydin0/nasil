/**
 * Oyun detay sayfasında gösterilecek "İlgili Araç" butonları
 * game slug veya name'e göre eşleşir
 */
export const GAME_TOOL_LINKS = [
  // 101 / 51 Okey varyasyonları → 101 Yazboz
  {
    slugs: ['101-okey', '51-okey', 'yuzbir-okey', '101-okey-yuzbir'],
    names: ['101', '51', 'yüzbir'],
    link: '/araclar/101-yazboz',
    label: '101 Okey Yazboz',
    icon: 'Grid3X3',
  },
  // Klasik Okey varyasyonları → Okey Puan Sayacı
  {
    slugs: ['duz-okey', 'perisan-okey', 'okey', 'dusmeli-okey', 'klasik-okey'],
    names: ['okey', 'düşmeli'],
    link: '/araclar/okey-sayaci',
    label: 'Okey Puan Sayacı',
    icon: 'Trophy',
  },
  // Batak ve türleri → tarayıcıda oynanan sürüm
  {
    slugs: ['batak', 'esli-batak', 'ihaleli-batak', 'ihalesiz-batak', 'gommeli-batak'],
    names: ['batak'],
    link: '/oyun/batak/oyna',
    label: 'Hemen Oyna',
    note: 'İhaleli, eşli, koz maça, gömmeli; botlarla ya da online',
    icon: 'Play',
  },
  // Batak varyasyonları → Batak Yazboz
  {
    slugs: ['batak', 'esli-batak', 'ihaleli-batak', 'ihalesiz-batak', 'gommeli-batak', 'king'],
    names: ['batak', 'king', 'eşli batak', 'ihaleli batak', 'gömmeli batak'],
    link: '/araclar/batak-yazboz',
    label: 'Batak & King Yazboz',
    icon: 'PencilLine',
  },
  // Satranç → üç boyutlu tahta
  {
    slugs: ['satranc'],
    names: ['satranç'],
    link: '/oyun/satranc/oyna',
    label: 'Hemen Oyna',
    note: '3D tahtada bilgisayara karşı ya da arkadaşınla online',
    icon: 'Play',
  },
  // Dost Kazığı → tarayıcıda oynanan sürüm
  {
    slugs: ['dost-kazigi'],
    names: ['dost kazığı'],
    link: '/oyun/dost-kazigi/oyna',
    label: 'Hemen Oyna',
    note: 'Botlara karşı ya da arkadaşlarınla online',
    icon: 'Play',
  },
  // Pişti → tarayıcıda oynanan sürüm
  {
    slugs: ['pisti'],
    names: ['pişti'],
    link: '/oyun/pisti/oyna',
    label: 'Hemen Oyna',
    note: 'Bilgisayara karşı ya da arkadaşınla online',
    icon: 'Play',
  },
  // İsim Şehir Hayvan → online oyun + harf harf cevap listeleri
  {
    slugs: ['isim-sehir-hayvan'],
    names: ['isim şehir'],
    link: '/araclar/isim-sehir-hayvan',
    label: 'İsim Şehir Hayvan online oyna',
    note: 'Arkadaşlarınla telefondan, indirmeden',
    icon: 'PencilLine',
  },
  {
    slugs: ['isim-sehir-hayvan'],
    names: ['isim şehir'],
    link: '/araclar/isim-sehir-hayvan/cevaplar',
    label: 'İsim şehir hayvan cevapları',
    note: 'Harf harf isim, şehir, hayvan listeleri',
    icon: 'PencilLine',
  },
];

/**
 * Oyun slug veya name'e göre ilgili aracı bulur
 * @param {Object} game - { slug, name }
 * @returns {Object|null} { link, label } veya null
 */
export function getToolForGame(game) {
  return getToolsForGame(game)[0] || null;
}

/** Oyunla eşleşen bütün bağlantılar (çoğu oyunda tek, İsim Şehir'de oyun + cevaplar). */
export function getToolsForGame(game) {
  if (!game) return [];

  const slug = (game.slug || '').toLowerCase().replace(/\s/g, '-');
  const name = (game.name || '').toLocaleLowerCase('tr');
  if (!slug && !name) return [];

  return GAME_TOOL_LINKS.filter((tool) => {
    const slugMatch = slug && tool.slugs.some((s) => slug.includes(s) || s.includes(slug));
    const nameMatch = name && tool.names.some((n) => name.includes(n));
    return slugMatch || nameMatch;
  }).map((tool) => ({ link: tool.link, label: tool.label, note: tool.note || 'Bu oyun için özel araç', play: tool.icon === 'Play' }));
}
