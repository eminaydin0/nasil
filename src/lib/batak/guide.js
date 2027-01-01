/**
 * Batak masasının metinleri. "Nasıl oynanır?" penceresi ve botlara giden statik sayfa buradan okur.
 * Ayrıntılı rehber veritabanındaki /oyun/batak kaydıdır; buradaki kurallar bu masada geçerli olanlardır.
 */
export const PLAY_PATH = '/oyun/batak/oyna';
export const GUIDE_PATH = '/oyun/batak';

export const PLAY_SEO = {
  title: 'Batak Oyna: İhaleli, Eşli, Koz Maça, Gömmeli',
  description:
    'Batak oyna: ihaleli, eşli, koz maça ya da gömmeli. Bilgisayara karşı ya da arkadaşlarınla telefondan online. İndirme ve üyelik yok, puanı oyun yazar.',
  keywords: 'batak oyna, online batak, ihaleli batak oyna, eşli batak oyna, koz maça oyna, gömmeli batak oyna, 3 kişilik batak, bedava batak, batak oyunu',
};

export const SHORT = 'Kaç el alacağını söyleyip sözünü tutmaya çalıştığın, kozlu iskambil oyunu. İhaleli, eşli, koz maça ve gömmeli türleri bilgisayara karşı ya da arkadaşlarınla online oynanır.';

export const RULES = [
  'Kartlar: Büyükten küçüğe As, Kral, Kız, Vale, 10 ve aşağısıdır. Dört kişiye 13’er kart dağıtılır.',
  'İhale: Sırayla herkes kaç el alacağını söyler ya da pas der. İhale 4’ten başlar, her söz öncekinden büyük olur. Pas diyen bir daha konuşamaz. Herkes pas derse kartlar yeniden dağıtılır.',
  'Koz: İhaleyi alan koz rengini seçer ve ilk kartı atar. Kozun 2’si bile başka rengin Asını yener.',
  'Kart atmak: Açılan renkten atarsın; yerdekini geçebiliyorsan geçmek zorundasın. O renk yoksa koz atarsın, yerde koz varsa daha büyüğünü. İkisi de yoksa istediğini atarsın. Atamayacağın kartlar masada kararır.',
  'Koz düşmeden: Biri koz atana kadar el kozla başlatılamaz. Elinde yalnız koz kalan bunun dışındadır.',
  'Puan: İhaleyi alan sözünü tutarsa aldığı el kadar yazar, tutamazsa batar ve ihale kadar eksi yazar. Ötekiler aldıkları el kadar yazar; hiç el alamayan ihale kadar eksi yazar.',
  'Eşli: Karşılıklı oturanlar ortaktır. Aldıkları eller ve puanları birdir; ihaleyi biri alınca ikisi birden tutmaya çalışır.',
  'Koz maça: İhale yoktur, koz hep maçadır. Herkes en az 1 olmak üzere kaç el alacağını söyler. Sözünü tutan söylediği sayıyı, tutamayan aynı sayıyı eksi yazar. Fazla alınan el puan getirmez.',
  'Gömmeli: Üç kişi oynar, herkese 16 kart dağıtılır, 4 kart yerde kapalı kalır. İhaleyi alan bu kartları eline alır, kozu seçer ve istediği 4 kartı gömer. Gömülen kartlar kimseye el yazmaz.',
  'Bitiş: Seçilen tur sayısı (3, 5 ya da 11) dolunca puanı en yüksek olan kazanır.',
];
