/**
 * Dost Kazığı metinleri. "Nasıl oynanır?" penceresi buradan okur; rehber sayfasının veritabanı kaydı
 * da bu metinden üretilir: npm run build:dost-kazigi-sql
 */
export const PLAY_PATH = '/oyun/dost-kazigi/oyna';
export const GUIDE_PATH = '/oyun/dost-kazigi';

export const PLAY_SEO = {
  title: 'Dost Kazığı Oyna: Online ve Botlara Karşı',
  description:
    'Dost Kazığı kart oyununu ücretsiz oyna: botlara karşı ya da arkadaşlarınla online, 2-4 kişi. İndirme ve üyelik yok, puanı oyun kendisi hesaplar.',
  keywords: 'dost kazığı oyna, dost kazığı online, dost kazığı kart oyunu, dost kazığı kuralları, online iskambil oyunu, arkadaşlarla kart oyunu',
};

export const GUIDE = {
  players: '2-4 kişi',
  shortDescription: 'Eşleşen kartları alıp rakibinin önüne yıktığın, en az ceza puanıyla bitirenin kazandığı 2-4 kişilik iskambil oyunu.',
  description:
    'Dost Kazığı, jokersiz 52 kartlık tek desteyle oynanan bir iskambil oyunudur. Kartlar ortaya atılır. Elinizdeki kart ortada açık duran bir kartla ya da bir rakibin önündeki yığının üst kartıyla aynı sayıdaysa o kartları alır, hepsini bir dostunuzun önüne yıkarsınız.\n\nHerkesin önünde açık bir ceza yığını birikir ve her kartın bir ceza puanı vardır. En düşük puanı toplayan kazanır. 3\'lüler 30, J\'ler (Vale) 20 puanla en tehlikeli kartlardır.\n\nOyun 2, 3 ya da 4 kişiyle oynanır. Sitedeki sürümde botlara karşı ya da arkadaşlarınla telefondan online oynayabilir, maçı 1, 3 ya da 5 tur kurabilirsin.',
  rules: [
    'Hazırlayın: Jokersiz 52 kartlık tek deste karıştırılır. Ortaya 4 kart açık olarak yan yana dizilir, herkese 4 kart dağıtılır.',
    'Yığınları bilin: Ortadaki 4 açık kartın her biri eşleşebilir. Bunların yanında ortaya atılan kartların yığını, herkesin önünde de açık bir ceza yığını olur; ikisi de boş başlar ve yalnızca en üstteki kartları eşleşir. Renk önemsizdir, yalnızca sayı ya da figür eşleşir.',
    'Sırayı bilin: Dağıtanın sağındaki başlar, sıra saat yönünün tersine döner. Her sırada elden tam 1 kart oynanır, pas geçilmez.',
    'Ortaya atın: Elinizdeki hiçbir kart eşleşmiyorsa bir kartı ortaya, atılan kartların yığınına atarsınız. 4 açık kartın üstüne kart konmaz, alınanların yeri de doldurulmaz.',
    'Ortadan kazık atın: Kartınız açık duran bir kartla ya da atılan yığının üst kartıyla aynı sayıdaysa ortada açık duran ve yığının üstünde olan o sayıdaki kartların hepsini alır, kendi kartınızla birlikte istediğiniz rakibin önüne koyarsınız.',
    'Rakipten alıp kazık atın: Kartınız bir rakibin üst kartıyla aynı sayıdaysa onun üstünde o sayıdan kaç kart varsa alır, kendi kartınızla birlikte istediğiniz rakibe verirsiniz. İsterseniz kartınızı aynı rakibin üstüne bırakırsınız.',
    'Kendi önünüzden kurtulun: Kartınız kendi üst kartınızla aynı sayıdaysa önünüzün üstünde o sayıdan kaç kart varsa alır, kendi kartınızla birlikte istediğiniz rakibe verirsiniz.',
    'Zorunluluğu bilin: Elinizdeki herhangi bir kart eşleşiyorsa kazık atmak zorundasınız, ortaya atamazsınız. Kimse kendi önüne kart koyamaz.',
    'Yeniden dağıtın: Herkesin eli bitince desteden 4\'er kart daha dağıtılır, sıra kaldığı yerden sürer. Deste ve eller bitince tur biter; ortada kalan kartlar sayılmaz.',
    'Puanlayın: Önünüzdeki her 3 için 30, her J (Vale) için 20, her Q (Kız), K (Kral) ve A (As) için 10, diğer kartlar için üstündeki sayı kadar ceza yazılır.',
    'Maçı bitirin: Maç 1, 3 ya da 5 tur sürer, puanlar toplanır ve her turda dağıtıcılık sağdakine geçer. En düşük toplam kazanır, eşitlikte birincilik paylaşılır.',
  ],
  tips: [
    "Yeni başlayanlar için: Önünüzdeki üst karta dikkat edin. O sayıdan kart rakiplerin elindeyse üstüne bir ceza daha gelebilir; sizin elinizdeyse o kartlardan kurtulabilirsiniz.",
    'Orta seviye taktik: Puanı en düşük rakipten kart almayın, onu rahatlatırsınız. Kartınızı onun üstüne bırakmak çoğu zaman daha iyidir.',
    'İleri seviye taktik: Ortaya pahalı kart atmayın. Ortada açık duran bir 3 ya da J, eşi elinde olan için hazır bir kazıktır.',
  ],
  faq: [
    { question: "Dost Kazığı'nda amaç nedir?", answer: 'En az ceza puanıyla bitirmektir. Eşleşen kartları alıp rakiplerin önüne yıkar, kendi önünüzde az puan birikmesini umarsınız.' },
    { question: 'Dost Kazığı kaç kişiyle ve hangi kartlarla oynanır?', answer: "2, 3 ya da 4 kişiyle, jokersiz 52 kartlık tek desteyle oynanır. Herkese 4 kart dağıtılır, eller bitince desteden 4'er kart daha verilir." },
    { question: "Dost Kazığı'nda hangi kart kaç puan?", answer: '3 kartı 30, J (Vale) 20, Q (Kız), K (Kral) ve A (As) 10 ceza puanıdır. Diğer kartlar üstündeki sayı kadardır. Destedeki toplam ceza 524 puandır.' },
    { question: 'Eşleşen kartım varken ortaya kart atabilir miyim?', answer: 'Hayır. Elinizdeki herhangi bir kartla kazık atılabiliyorsa kazık atmak zorundasınız. Birden fazla seçenek varsa hangisini oynayacağınıza siz karar verirsiniz.' },
    { question: 'Dost Kazığı online oynanır mı?', answer: 'Evet. Bu sitede botlara karşı ya da arkadaşlarınızla telefondan ücretsiz oynanır. Masayı kuran bağlantıyı ya da 5 haneli oda kodunu paylaşır, uygulama indirmek gerekmez.' },
  ],
};
