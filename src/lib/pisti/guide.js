/**
 * Pişti masasının metinleri. "Nasıl oynanır?" penceresi ve botlara giden statik sayfa buradan okur.
 * Ayrıntılı rehber veritabanındaki /oyun/pisti kaydıdır; buradaki kurallar bu masada geçerli olanlardır.
 */
export const PLAY_PATH = '/oyun/pisti/oyna';
export const GUIDE_PATH = '/oyun/pisti';

export const PLAY_SEO = {
  title: 'Pişti Oyna: Online ve Bilgisayara Karşı, Ücretsiz',
  description:
    'Pişti oyna: bilgisayara karşı tekli ya da eşli, istersen arkadaşınla telefondan online. İndirme ve üyelik yok; puanı ve piştileri oyun kendisi sayar.',
  keywords: 'pişti oyna, online pişti, pişti oyunu, bedava pişti, eşli pişti oyna, arkadaşınla pişti, pişti kuralları, internetsiz pişti',
};

export const SHORT = 'Ortadaki kartın aynısını atıp yığını topladığın, tek kartı yakalayınca pişti yaptığın iskambil oyunu. Bilgisayara karşı ya da arkadaşınla online oynanır.';

export const RULES = [
  'Dağıtım: 52 kartlık deste karılır. Ortaya üçü kapalı, biri açık dört kart konur; herkese dört kart dağıtılır. Açılan kart Vale olmaz.',
  'Sıra: Sırası gelen elinden bir kartı ortaya atar. Pas geçilmez.',
  'Almak: Attığın kart ortanın en üstündeki kartla aynı sayıdaysa ortadaki bütün kartları alırsın. Renk önemsizdir. Ortayı ilk alan, altta kalan 3 kapalı kartı da alır ve onları yalnız kendisi görür.',
  'Vale: Vale (J) üstteki kart ne olursa olsun ortayı toplar. Boş ortaya atılan Vale ise orada kalır.',
  'Pişti: Ortada tek kart varken aynısını atarsan pişti yaparsın, 10 puan. Tek Valenin üstüne Vale atmak 20 puandır. Valeyle başka bir tek kartı almak pişti sayılmaz.',
  'Yeniden dağıtım: Eller bitince desteden dörder kart daha dağıtılır. Deste bitince ortada kalan kartlar ortayı en son alana gider.',
  'Puan: Her As ve her Vale 1, Sinek 2 iki, Karo 10 üç puandır. Kartların çoğunu toplayan 3 puan alır; eşitlikte bu puan yazılmaz.',
  'Bitiş: Seçilen puana (51, 101 ya da 151) ilk ulaşan kazanır. Birden çok geçen varsa çok olan kazanır, eşitlikte bir el daha oynanır.',
  'Tekli ve eşli: Teklide 2, 3 ya da 4 kişi herkes kendine oynar. Eşlide dört kişi vardır; karşılıklı oturanlar ortaktır, topladıkları kartlar ve puanları birdir. Kimin kiminle eş olacağını masayı kuran seçer.',
];
