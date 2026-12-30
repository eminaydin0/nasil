/**
 * Oyunların "mini site" içeriği: /oyun/:slug sayfasına ek bölümler ve /oyun/:slug/:konu alt sayfaları.
 * React sayfası (components/game/GuideSections.jsx, pages/GameGuide) ve botlara giden statik HTML
 * (lib/gameGuideHtml.js) aynı veriyi okur; iki yerde metin farkı oluşmaz.
 *
 * Kurallar:
 *  - Alt sayfa yalnız ayrı bir soruya tam cevap verebiliyorsa açılır. Doldurma sayfa yok.
 *  - Masadan masaya değişen kural "ev kuralı" diye yazılır, tek doğru gibi gösterilmez.
 *  - Metni değişen oyunun `updated` alanı elle güncellenir (sitemap lastmod).
 *  - Modül saf kalmalı: ikon, React yok. seoTitle marka eki hariç en fazla 48 karakter.
 *
 *  - `variants`: kendi rehberi olmayan türler; sayfalarında ana oyunun menüsü gösterilir.
 *
 * Bölüm (section): { id, title, blocks }
 * Blok: { p } | { list } | { steps } | { note } | { table: { caption, head, rows } }
 */

const p = (text) => ({ p: text });
const list = (...items) => ({ list: items });
const steps = (...items) => ({ steps: items });
const note = (text) => ({ note: text });
const table = (caption, head, rows) => ({ table: { caption, head, rows } });

export const GAME_GUIDES = {
  batak: {
    name: 'Batak',
    category: 'Kağıt Oyunları',
    variants: ['ihaleli-batak', 'esli-batak', 'gommeli-batak', 'ihalesiz-batak'],
    updated: '2026-12-31',
    links: [
      { to: '/oyun/ihaleli-batak', label: 'İhaleli Batak' },
      { to: '/oyun/esli-batak', label: 'Eşli Batak' },
      { to: '/oyun/gommeli-batak', label: 'Gömmeli Batak' },
      { to: '/oyun/ihalesiz-batak', label: 'İhalesiz Batak' },
    ],
    sections: [
      {
        id: 'kart-siralamasi',
        title: 'Batakta kart sıralaması nasıl?',
        blocks: [
          p('Her renkte büyükten küçüğe sıra As, Papaz, Kız, Vale, 10, 9, 8, 7, 6, 5, 4, 3, 2 şeklindedir. Kozun en küçüğü olan 2 bile diğer renklerin asını yener. Dört kişiye 13’er kart dağıtıldığı için bir turda tam 13 el oynanır; dört oyuncunun aldığı ellerin toplamı her zaman 13 eder.'),
        ],
      },
      {
        id: 'batak-turleri',
        title: 'Batak türleri arasındaki fark ne?',
        blocks: [
          table('Batak türleri', ['Tür', 'Kaç kişi', 'Koz', 'İhale'], [
            ['İhaleli Batak', '4, herkes tek', 'İhaleyi alan seçer', 'Genelde 5’ten başlar'],
            ['Eşli Batak', '4, ikişerli takım', 'İhaleyi alan seçer', 'Genelde 8’den başlar'],
            ['Gömmeli Batak', '4, herkes tek', 'İhaleyi alan seçer', 'Genelde 8’den başlar, yerdeki 4 kart alınır'],
            ['İhalesiz Batak', '4, herkes tek', 'Hep maça', 'İhale yok, herkes kendi sayısını söyler'],
          ]),
          p('Yalnızca “batak oynayalım” dendiğinde çoğu masada kastedilen İhaleli Batak’tır. Bu sayfadaki kurallar da onu anlatır.'),
        ],
      },
      {
        id: 'puan-ozeti',
        title: 'Batakta puan nasıl yazılır?',
        blocks: [
          table('Batak puan özeti', ['Durum', 'Yazılan puan'], [
            ['İhaleyi alan sözünü tuttu', 'Söylediği sayı kadar artı'],
            ['İhaleyi alan battı', 'Söylediği sayı kadar eksi'],
            ['Diğer oyuncu en az bir el aldı', 'Aldığı her el için 1 artı'],
            ['Diğer oyuncu hiç el alamadı', 'İhale sayısı kadar eksi'],
          ]),
        ],
      },
    ],
    pages: [
      {
        slug: 'puanlama',
        label: 'Puanlama',
        seoTitle: 'Batak Puanlama: Batınca Kaç Puan Yazılır?',
        heading: 'Batakta puan nasıl hesaplanır?',
        description: 'Batakta ihaleyi tutturan söylediği sayı kadar artı, batan aynı kadar eksi yazar. Hiç el alamayanın cezası, 10 katlı sayım ve örnek bir puan tablosu burada.',
        intro: 'İhaleyi alan oyuncu sözünü tutarsa söylediği sayı kadar artı, tutamazsa aynı sayı kadar eksi puan yazar. Diğer oyuncular aldıkları her el için 1 puan alır; hiç el alamayan ihale kadar eksi yazar.',
        sections: [
          {
            id: 'tablo',
            title: 'Batak puan tablosu',
            blocks: [
              table('6 ihalesine göre yazılan puanlar', ['Oyuncu', 'Aldığı el', 'Tekli sayım', '10 katlı sayım'], [
                ['İhaleyi alan, tutturdu', '6 veya daha fazla', '+6', '+60'],
                ['İhaleyi alan, battı', '5 veya daha az', '−6', '−60'],
                ['Diğer oyuncu', '3', '+3', '+30'],
                ['Diğer oyuncu', '0', '−6', '−60'],
              ]),
              p('İki sayım arasında oyun açısından fark yoktur. 10 katlı yazan masalarda bütün puanlar 10 ile çarpılır.'),
            ],
          },
          {
            id: 'ornek',
            title: 'Örnek: bir turun puanı',
            blocks: [
              p('Ayşe 7 ile ihaleyi aldı. Tur bitince Ayşe 7, Mert 4, Can 2, Elif 0 el almış olsun. Toplam 13 eder.'),
              table('7 ihalesinin yazımı', ['Oyuncu', 'El', 'Puan'], [
                ['Ayşe (ihale 7)', '7', '+7'],
                ['Mert', '4', '+4'],
                ['Can', '2', '+2'],
                ['Elif', '0', '−7'],
              ]),
              p('Ayşe 6 elde kalsaydı batar ve −7 yazardı. Aldığı 6 el ona puan getirmezdi.'),
            ],
          },
          {
            id: 'fazla-el',
            title: 'Fazladan alınan el puan getirir mi?',
            blocks: [
              p('En yaygın sayımda getirmez: 6 deyip 9 el alan da 6 puan yazar. Bazı masalar ve bazı uygulamalar ihaleden fazla alınan her el için 1 puan daha ekler. Bu yüzden eli gereğinden düşük söylemek çoğu masada kazanç kaybıdır.'),
            ],
          },
          {
            id: 'bitis',
            title: 'Batak ne zaman biter?',
            blocks: [
              p('Üç yaygın bitiş vardır: önceden belirlenen tur sayısı (çoğunlukla 10 ya da 11), hedef puana ilk ulaşma veya herkesin eşit sayıda dağıtım yapması. Tur sonunda toplamı en yüksek olan kazanır.'),
              note('Ev kuralı: hiç el alamama cezası ve fazla el puanı masadan masaya değişir. İlk kart dağıtılmadan bu ikisini konuşun.'),
            ],
          },
        ],
        faqs: [
          { question: 'Batakta batmak ne demek?', answer: 'İhaleyi alan oyuncunun söylediği kadar el alamamasıdır. Batan oyuncu söylediği sayı kadar eksi puan yazar.' },
          { question: 'İhaleyi almayan oyuncu batar mı?', answer: 'Yaygın kuralda hiç el alamayan oyuncu da batmış sayılır ve ihale sayısı kadar eksi yazar. Bir el bile alırsa ceza yazmaz.' },
          { question: 'Eşli batakta puan nasıl yazılır?', answer: 'Eşlerin elleri toplanır ve puan takıma tek satır olarak yazılır. İhaleyi alan takım sözünü tutamazsa ihale kadar eksi yazar.' },
        ],
      },
      {
        slug: 'ihale-ve-koz',
        label: 'İhale ve koz',
        seoTitle: 'Batakta İhale Nasıl Yapılır? Koz Kuralları',
        heading: 'Batakta ihale ve koz kuralları',
        description: 'Batakta ihale kaçtan başlar, herkes pas derse ne olur, koz ne zaman çıkar, kart yükseltmek zorunlu mu? İhale ve koz kurallarının tamamı, örneklerle.',
        intro: 'İhale genelde 5’ten başlar ve en fazla 13’e çıkar. En yüksek sayıyı söyleyen kozu seçer, ilk kartı da o oynar. Herkes pas derse ihale 4’ten bir oyuncuya kalır.',
        sections: [
          {
            id: 'ihale',
            title: 'İhale adım adım nasıl yapılır?',
            blocks: [
              steps(
                'Kartlar dağıtılır, herkes eline bakar.',
                'Sırası gelen, alacağını düşündüğü el sayısını söyler ya da pas der. Her yeni teklif bir öncekinden yüksek olmalıdır.',
                'Pas diyen o turda yeniden ihaleye giremez.',
                'En yüksek teklif kalınca ihale biter; o oyuncu koz rengini söyler.',
                'İlk kartı ihaleyi alan oyuncu atar.',
              ),
              p('Herkes pas derse ihale 4’e düşer ve bir oyuncuya mecburen kalır. Bunun ilk konuşan mı yoksa kartı dağıtan mı olduğu masaya göre değişir.'),
            ],
          },
          {
            id: 'kac-denir',
            title: 'Elime göre kaç demeliyim?',
            blocks: [
              p('Kesin sayılacak elleri toplayın: her as bir eldir, papazın yanında aynı renkten en az bir kart daha varsa onu da sayın. Koz yapacağınız renkte dörtten fazla kartınız varsa dördüncüden sonraki her kart büyük olasılıkla bir el getirir.'),
              p('Örnek: maçada As, Papaz, Vale, 9, 6 ve kupada As, 4 olan bir elde maça kozken 5 makul bir tekliftir, 6 ise risk almaktır.'),
            ],
          },
          {
            id: 'koz-ne-zaman',
            title: 'Koz ne zaman atılır?',
            blocks: [
              table('Sıra size gelince ne atılır?', ['Elinizdeki durum', 'Yapılacak'], [
                ['Yere açılan renkten kartınız var', 'O renkten atarsınız'],
                ['Aynı renkte yerdekinden büyük kartınız var', 'Büyüğünü atarsınız'],
                ['O renk yok, koz var', 'Koz atarsınız'],
                ['Yerde koz var, sizde daha büyüğü var', 'Büyük kozu atarsınız'],
                ['O renk de koz da yok', 'İstediğiniz kartı atarsınız'],
              ]),
              p('Koz düşmeden kozla çıkılmaz: bir oyuncu renksiz kalıp koz atana kadar kimse eli kozla başlatamaz. Elinde yalnızca koz kalan oyuncu bunun dışındadır.'),
              note('Ev kuralı: yükseltme zorunluluğu ve kozla çıkma yasağı her masada aynı uygulanmaz. Oyuna başlamadan sorun.'),
            ],
          },
        ],
        faqs: [
          { question: 'Batakta ihale en az kaçtan başlar?', answer: 'Yaygın kuralda 5’ten başlar. Bazı masalar 4’ü de kabul eder. Eşli ve gömmeli batakta alt sınır genelde 8’dir.' },
          { question: 'Batakta herkes pas derse ne olur?', answer: 'İhale 4’ten bir oyuncuya kalır. Masaya göre bu kişi ilk konuşan ya da kartı dağıtandır.' },
          { question: 'Batakta kart yükseltmek zorunlu mu?', answer: 'Çoğu masada evet: aynı renkten daha büyük kartınız varsa onu atmanız gerekir.' },
          { question: 'Batakta ilk kartı kim atar?', answer: 'İhaleyi alan ve kozu seçen oyuncu atar. Sonraki elleri bir önceki eli alan başlatır.' },
        ],
      },
    ],
  },

  '101-okey': {
    name: '101 Okey',
    category: 'Masa Oyunları',
    variants: [],
    updated: '2026-12-31',
    links: [
      { to: '/oyun/okey', label: 'Okey' },
      { to: '/oyun/51-okey', label: '51 Okey' },
      { to: '/oyun/duz-okey', label: 'Düz Okey' },
    ],
    sections: [
      {
        id: 'tas-sayilari',
        title: '101’de kaç taş dağıtılır, ortada kaç taş kalır?',
        blocks: [
          p('106 taşın 22’si oyuna başlayana, 21’er tanesi diğer üç oyuncuya verilir. Bir taş gösterge olarak açılır, ortada çekilecek 20 taş kalır. Yani 101’de el kısa sürer: elinizi açmayı çok bekletirseniz taş bitebilir.'),
        ],
      },
      {
        id: 'ceza-ozeti',
        title: '101’de el sonunda kaç puan yazılır?',
        blocks: [
          table('101 el sonu puanları', ['Bitiş', 'Biten', 'El açmamış oyuncu', 'El açmış oyuncu'], [
            ['Normal bitiş', '−101', '+202', 'Elinde kalan taşların toplamı'],
            ['Okey atarak ya da çiftle bitiş', '−202', '+404', 'Kalan taşların toplamının 2 katı'],
          ]),
          p('101’de puan cezadır: gün sonunda toplamı en düşük olan kazanır.'),
        ],
      },
    ],
    pages: [
      {
        slug: 'ceza-puanlari',
        label: 'Ceza puanları',
        seoTitle: '101 Okey Ceza Puanları: 101, 202, 404 Nedir?',
        heading: '101 Okey ceza puanları tablosu',
        description: '101 okeyde el açmayan 202, okeyle ya da çiftle bitilirse 404 ceza yazar. İşler taş atma, okey atma, yanlış açma cezaları ve örnek hesap tek tabloda.',
        intro: 'El açmadan yakalanan oyuncu 202 ceza yazar. Rakip okey atarak ya da çiftle biterse bu ceza 404 olur. Yanlış el açma, okeyi yere atma ve işler taş atma gibi hatalar 101 ceza getirir.',
        sections: [
          {
            id: 'el-sonu',
            title: 'El sonunda yazılan puanlar',
            blocks: [
              table('Bitiş şekline göre puanlar', ['Bitiş', 'Biten oyuncu', 'El açmamış', 'Seri açmış', 'Çift açmış'], [
                ['Normal bitiş', '−101', '202', 'Kalan taş toplamı', 'Toplamın 2 katı'],
                ['Okey atarak bitiş', '−202', '404', 'Toplamın 2 katı', 'Toplamın 4 katı'],
                ['Çiftle bitiş', '−202', '404', 'Toplamın 2 katı', 'Toplamın 4 katı'],
                ['Çiftle ve okey atarak', '−404', '808', 'Toplamın 4 katı', 'Toplamın 8 katı'],
              ]),
              p('Tablodaki mantık tektir: okey atarak bitmek puanı ikiye katlar, çiftle bitmek de ikiye katlar. Çift açıp elinde taş kalan oyuncunun kendi cezası ayrıca iki kat yazılır.'),
            ],
          },
          {
            id: 'hata-cezalari',
            title: 'Hangi hatalar 101 ceza yazdırır?',
            blocks: [
              table('Oyun içi cezalar', ['Hata', 'Ceza'], [
                ['Okeyi yere atmak (bitiş taşı değilse)', '101'],
                ['İşler taş atmak: yerdeki bir pere uyan taşı atmak', '101'],
                ['Yanlış el açmak: toplamın 101’e ulaşmaması ya da geçersiz per', '101'],
                ['El sonunda okeyin elde kalması', '101'],
              ]),
              p('El sonunda elde kalan okey, diğer taşların toplamına eklenen ayrı bir 101’dir. Bu yüzden sona doğru okeyi elde bekletmek pahalıya gelir.'),
            ],
          },
          {
            id: 'ornek',
            title: 'Örnek: ceza nasıl hesaplanır?',
            blocks: [
              p('Bora normal bitti. Selin elini açmış, elinde 4, 9 ve 12 kalmış. Deniz elini hiç açamamış. Ece seri açmış, elinde 7 ve okey kalmış.'),
              table('Örnek elin yazımı', ['Oyuncu', 'Hesap', 'Puan'], [
                ['Bora', 'Normal bitiş', '−101'],
                ['Selin', '4 + 9 + 12', '25'],
                ['Deniz', 'El açmadı', '202'],
                ['Ece', '7 + okey cezası 101', '108'],
              ]),
            ],
          },
          {
            id: 'esli',
            title: 'Eşli 101’de ceza nasıl yazılır?',
            blocks: [
              p('Eşlerin puanları toplanıp takım hanesine yazılır. Birçok masada eşi biten oyuncunun elindeki taşlar sayılmaz; bu, en sık tartışılan ev kuralıdır.'),
              note('Ev kuralı: “yandan verdiğin taşla açtırma” cezası, taşın 10 katı yazılması ve elden bitmenin katlanması masadan masaya değişir. Başlamadan önce anlaşın.'),
            ],
          },
        ],
        faqs: [
          { question: '101’de el açmayan kaç ceza yer?', answer: 'Normal bitişte 202 yazar. Rakip okey atarak ya da çiftle bitirirse 404, ikisi birlikte olursa 808 yazar.' },
          { question: '101’de işler taş atmanın cezası ne?', answer: 'Yerdeki açılmış bir pere uyan taşı atan oyuncu 101 ceza yazar. Bitiş taşı bunun dışındadır.' },
          { question: '101’de okey elde kalırsa ne olur?', answer: 'Okeyi elinde kalan oyuncu 101 ceza yazar; diğer taşlarının toplamı buna eklenir.' },
          { question: '101’i kim kazanır?', answer: 'Belirlenen el sayısı bitince toplam puanı en düşük olan oyuncu ya da takım kazanır.' },
        ],
      },
      {
        slug: 'el-acma',
        label: 'El ve çift açma',
        seoTitle: '101 Okeyde El Nasıl Açılır? Çift Açma, Katlama',
        heading: '101 Okeyde el nasıl açılır?',
        description: '101 okeyde el açmak için perlerin toplamı en az 101 olmalı ya da 5 çift gerekir. Per toplamını hızlı hesaplama, katlamalı oyun ve çift açma örneklerle.',
        intro: 'Elinizdeki perlerin sayı toplamı en az 101 olunca ya da en az 5 çiftiniz olunca açarsınız. İkisi karıştırılamaz: ya seri ve grupla ya da yalnız çiftle açılır.',
        sections: [
          {
            id: 'hesap',
            title: 'Per toplamı hızlı nasıl hesaplanır?',
            blocks: [
              p('Üç taşlı bir perde ortadaki sayıyı 3 ile çarpın. 8-9-10 serisi 27, üç tane 9 da 27 eder. Dört taşlı seride ortadaki iki sayıyı toplayıp 2 ile çarpın: 5-6-7-8 için 13 × 2 = 26.'),
              table('Tam 101 eden örnek el', ['Per', 'Hesap', 'Değer'], [
                ['Kırmızı 11-12-13', '12 × 3', '36'],
                ['Üç renkte 9', '9 × 3', '27'],
                ['Mavi 5-6-7-8', '13 × 2', '26'],
                ['Üç renkte 4', '4 × 3', '12'],
                ['Toplam', '', '101'],
              ]),
              p('Okey, yerine geçtiği taşın değeriyle sayılır. 11-okey-13 serisinde okey 12’dir.'),
            ],
          },
          {
            id: 'cift',
            title: 'Çift açma nasıl yapılır?',
            blocks: [
              p('Çift, rengi ve sayısı aynı iki taştır: iki siyah 7 bir çifttir, siyah 7 ile kırmızı 7 çift değildir. En az 5 çift gerekir; sayı toplamına bakılmaz.'),
              p('Çift açan oyuncu elinde taşla yakalanırsa kalan taşların iki katını yazar. Karşılığında çiftle bitirirse rakiplerin cezası ikiye katlanır.'),
            ],
          },
          {
            id: 'katlamali',
            title: 'Katlamalı 101 ne demek?',
            blocks: [
              p('Katlamalıda her açılış bir öncekinden yüksek olmalıdır. İlk oyuncu 108 ile açtıysa sıradaki en az 109 ile açar. Çift açmada da aynı mantık işler: 5 çift açıldıysa sonraki en az 6 çift ister.'),
              p('Katlamasız oyunda sınır herkes için hep 101 ya da 5 çifttir.'),
            ],
          },
          {
            id: 'yandan',
            title: 'Yandan taş ne zaman alınır?',
            blocks: [
              p('Solunuzdaki oyuncunun attığı taşı ancak o anda masada kullanacaksanız alırsınız. Elinizi açmadıysanız bu taş açtığınız perlerin içinde olmalıdır; değeri 101 hesabına girer. Açtıysanız yeni bir perde kullanmanız ya da yere işlemeniz gerekir.'),
            ],
          },
          {
            id: 'ne-zaman',
            title: 'Hemen açmalı mı, beklemeli mi?',
            blocks: [
              p('Açmayan oyuncu 202 yazar, açan yalnız elindeki taşları yazar. Ortada 20 taş olduğundan el çoğu zaman beş tur kadar sürer. Birkaç el daha beklemek bitirme şansı vermiyorsa açmak genellikle daha güvenlidir.'),
            ],
          },
        ],
        faqs: [
          { question: '101’de çift açmak için kaç çift gerekir?', answer: 'En az 5 çift gerekir. Katlamalı oyunda önceki oyuncu çift açtıysa onun çift sayısını geçmeniz gerekir.' },
          { question: 'Okey taşı el açarken kaç sayılır?', answer: 'Yerine geçtiği taşın sayısı kadar sayılır.' },
          { question: 'Seri ve çift aynı anda açılır mı?', answer: 'Hayır. Ya perlerle en az 101 ya da en az 5 çiftle açılır.' },
        ],
      },
    ],
  },

  okey: {
    name: 'Okey',
    category: 'Masa Oyunları',
    variants: ['duz-okey', '51-okey', 'perisan-okey'],
    updated: '2026-12-31',
    links: [
      { to: '/oyun/101-okey', label: '101 Okey' },
      { to: '/oyun/duz-okey', label: 'Düz Okey' },
      { to: '/oyun/51-okey', label: '51 Okey' },
      { to: '/oyun/perisan-okey', label: 'Perişan Okey' },
    ],
    sections: [
      {
        id: 'okey-turleri',
        title: 'Okey türleri arasındaki fark ne?',
        blocks: [
          table('Okey türleri', ['Tür', 'Dağıtılan taş', 'Taş masaya açılır mı?', 'Açma sınırı'], [
            ['Düz Okey', '14, başlayan 15', 'Hayır, biten elini gösterir', 'Yok'],
            ['101 Okey', '21, başlayan 22', 'Evet', '101 sayı ya da 5 çift'],
            ['51 Okey', '14, başlayan 15', 'Evet', '51 sayı'],
            ['Perişan Okey', '14, başlayan 15', 'Evet', 'Yok, en az üçlü per'],
          ]),
        ],
      },
    ],
    pages: [
      {
        slug: 'gosterge-ve-okey-tasi',
        label: 'Gösterge ve okey taşı',
        seoTitle: 'Okeyde Gösterge Nedir? Okey Taşı, Sahte Okey',
        heading: 'Okeyde gösterge, okey taşı ve sahte okey',
        description: 'Göstergenin aynı renkte bir büyüğü okeydir; gösterge 13 ise okey 1 olur. Sahte okeyin işi, gösterge yapma puanı ve ortada kalan taş sayısı örneklerle.',
        intro: 'Gösterge, dağıtımdan sonra yüzü açılan taştır. Aynı renkte bir büyüğü o elin okeyi olur ve her taşın yerine geçer. Sahte okey ise joker değildir; okey olan taşın kendi sayısı yerine kullanılır.',
        sections: [
          {
            id: 'tablo',
            title: 'Göstergeye göre okey hangi taş?',
            blocks: [
              table('Gösterge ve okey örnekleri', ['Gösterge', 'Okey taşı', 'Sahte okeyin değeri'], [
                ['Kırmızı 4', 'Kırmızı 5', 'Kırmızı 5'],
                ['Siyah 9', 'Siyah 10', 'Siyah 10'],
                ['Mavi 12', 'Mavi 13', 'Mavi 13'],
                ['Sarı 13', 'Sarı 1', 'Sarı 1'],
              ]),
              p('Her taştan ikişer tane olduğu için oyunda iki gerçek okey ve iki sahte okey bulunur.'),
            ],
          },
          {
            id: 'sahte-okey',
            title: 'Sahte okey ne işe yarar?',
            blocks: [
              p('Okey taşı joker olunca kendi sayısı boşta kalır. Sahte okey bu boşluğu doldurur. Gösterge kırmızı 4 ise okey kırmızı 5’tir; kırmızı 4-5-6 serisinde 5 yerine sahte okey konur. Sahte okeyi başka bir taşın yerine koyamazsınız.'),
            ],
          },
          {
            id: 'gosterge-yapma',
            title: 'Gösterge yapmak nedir?',
            blocks: [
              p('Göstergenin diğer eşi elinizdeyse ilk sıranızda gösterirsiniz. Yaygın sayımda bu 1 puandır; 20’den düşmeli oyunda rakiplerden 1’er puan düşer. İlk taşınızı attıktan sonra gösterme hakkı biter.'),
              note('Ev kuralı: bazı masalarda gösterge puanı hiç sayılmaz. Gösterge olarak sahte okey açılırsa taş geri konur ve yenisi açılır.'),
            ],
          },
          {
            id: 'ortadaki-tas',
            title: 'Dağıtımdan sonra ortada kaç taş kalır?',
            blocks: [
              p('Dört kişilik düz okeyde 15 + 14 + 14 + 14 = 57 taş dağıtılır. Göstergeyle birlikte 58 taş kullanılmış olur ve ortada çekilecek 48 taş kalır. Bu taşlar biter de kimse bitemezse el berabere sayılır.'),
            ],
          },
        ],
        faqs: [
          { question: 'Gösterge 13 olursa okey ne olur?', answer: 'Aynı rengin 1’i okey olur.' },
          { question: 'Sahte okey her taşın yerine geçer mi?', answer: 'Hayır. Yalnızca o elde okey olan taşın kendi rengi ve sayısı yerine geçer.' },
          { question: 'Okeyde kaç tane okey taşı vardır?', answer: 'Her elde iki gerçek okey ve iki sahte okey bulunur.' },
        ],
      },
    ],
  },

  pisti: {
    name: 'Pişti',
    category: 'Kağıt Oyunları',
    variants: [],
    updated: '2026-12-31',
    links: [],
    sections: [
      {
        id: 'puan-ozeti',
        title: 'Piştide hangi kart kaç puan?',
        blocks: [
          table('Pişti kart puanları', ['Kart', 'Puan'], [
            ['Karo 10', '3'],
            ['Sinek 2', '2'],
            ['Her As', '1'],
            ['Her Vale', '1'],
            ['En çok kartı toplamak', '3'],
            ['Pişti', '10'],
          ]),
        ],
      },
    ],
    pages: [
      {
        slug: 'puanlama',
        label: 'Puanlama',
        seoTitle: 'Pişti Puanlama: Hangi Kart Kaç Puan?',
        heading: 'Pişti puanları nasıl sayılır?',
        description: 'Piştide karo 10 üç, sinek 2 iki, as ve vale birer puandır; en çok kart 3, pişti 10 puan getirir. Vale piştisi, eşitlik ve örnek el hesabı burada.',
        intro: 'Karo 10 üç, sinek 2 iki, her as ve her vale bir puandır. En çok kartı toplayan 3 puan daha alır. Bunlar bir destede 16 puan eder; piştiler buna eklenir ve her biri 10 puandır.',
        sections: [
          {
            id: 'tablo',
            title: 'Pişti puan tablosu',
            blocks: [
              table('Bir destedeki puanlar', ['Kart', 'Destede kaç tane', 'Tanesi', 'Toplam'], [
                ['As', '4', '1', '4'],
                ['Vale', '4', '1', '4'],
                ['Karo 10', '1', '3', '3'],
                ['Sinek 2', '1', '2', '2'],
                ['En çok kart', '', '3', '3'],
                ['Toplam (piştiler hariç)', '', '', '16'],
              ]),
            ],
          },
          {
            id: 'pisti',
            title: 'Pişti kaç puan, vale piştisi kaç puan?',
            blocks: [
              p('Ortada tek kart varken aynısını atıp almak piştidir ve 10 puandır. Ortadaki tek kart Vale ise ve onu Vale ile alırsanız çoğu masada 20 puan yazılır.'),
              p('Vale ile başka bir tek kartı almak pişti sayılmaz. O kart yine sizin olur ama 10 puan gelmez.'),
            ],
          },
          {
            id: 'ornek',
            title: 'Örnek: el sonu hesabı',
            blocks: [
              table('İki kişilik örnek el', ['Sayım', 'Zeynep', 'Kerem'], [
                ['Toplanan kart', '30 kart: 3', '22 kart: 0'],
                ['As', '3 as: 3', '1 as: 1'],
                ['Vale', '1 vale: 1', '3 vale: 3'],
                ['Karo 10', '3', '0'],
                ['Sinek 2', '0', '2'],
                ['Pişti', '1 pişti: 10', '2 pişti: 20'],
                ['Toplam', '20', '26'],
              ]),
              p('Zeynep daha çok kart topladığı hâlde Kerem öndedir. Piştide sonucu çoğu zaman piştiler belirler.'),
            ],
          },
          {
            id: 'esitlik',
            title: 'Kart sayısı eşit olursa ne olur?',
            blocks: [
              p('İki taraf da 26 kart toplarsa 3 puan yaygın kuralda kimseye yazılmaz. Deste bitince ortada kalan kartları son eli alan toplar; bu kartlar sayıma girer ama pişti sayılmaz.'),
              note('Ev kuralı: vale piştisinin 20 mi 10 mu olduğu ve hedef puan (51, 101, 151) masaya göre değişir.'),
            ],
          },
        ],
        faqs: [
          { question: 'Piştide en çok kart kaç puan?', answer: '3 puan. 52 kartlık destede iki kişiyle bunu almak için en az 27 kart gerekir.' },
          { question: 'Vale ile alınca pişti olur mu?', answer: 'Ortadaki tek kart da Vale ise olur ve genelde 20 puan yazılır. Başka bir tek kartı Vale ile almak pişti değildir.' },
          { question: 'Pişti kaç puanda biter?', answer: 'Çoğunlukla 101’de biter. Kısa oyun için 51, uzun oyun için 151 seçilir.' },
        ],
      },
    ],
  },

  king: {
    name: 'King',
    category: 'Kağıt Oyunları',
    variants: [],
    updated: '2026-12-31',
    links: [{ to: '/oyun/batak', label: 'Batak' }],
    sections: [
      {
        id: 'oyunun-yapisi',
        title: 'King kaç elden oluşur?',
        blocks: [
          p('King dört kişiyle 20 el oynanır. Her oyuncu beş kez oyun seçer: üç kez ceza, iki kez koz. Altı ceza oyununun her biri bütün oyun boyunca en fazla iki kez seçilebilir. Herkese 13 kart dağıtılır, el oynama kuralı batağa benzer: yere açılan renkten kartı olan onu atmak zorundadır.'),
        ],
      },
      {
        id: 'ceza-ozeti',
        title: 'King oyunları ve puanları',
        blocks: [
          table('King oyunları', ['Oyun', 'Neden kaçılır?', 'Puan'], [
            ['El almaz', 'Her el', '−50'],
            ['Kupa almaz', 'Her kupa', '−30'],
            ['Erkek almaz', 'Her papaz ve vale', '−60'],
            ['Kız almaz', 'Her kız', '−100'],
            ['Son iki', 'Son iki elin her biri', '−180'],
            ['Rıfkı', 'Kupa papazı', '−320'],
            ['Koz', 'Kaçılmaz, el toplanır', 'El başına +50'],
          ]),
        ],
      },
    ],
    pages: [
      {
        slug: 'puanlama',
        label: 'Puanlama ve cezalar',
        seoTitle: 'King Puanlama: Rıfkı, Kız, Erkek Kaç Puan?',
        heading: 'King puanlama tablosu ve ceza oyunları',
        description: 'King’de rıfkı 320, kız 100, erkek 60, kupa 30, el 50, son iki 180 ceza yazar; kozda her el 50 artıdır. Toplamlar, kupa çıkma kuralı ve örnek burada.',
        intro: 'Rıfkı 320, her kız 100, her erkek 60, her kupa 30, her el 50 ve son iki elin her biri 180 eksi yazdırır. Koz oyununda her el 50 artıdır. 20 elin sonunda toplamı en yüksek olan kazanır.',
        sections: [
          {
            id: 'tablo',
            title: 'King ceza ve koz puanları',
            blocks: [
              table('King puan tablosu', ['Oyun', 'Tanesi', 'Kaç tane', 'Bir elde toplam'], [
                ['El almaz', '−50', '13 el', '−650'],
                ['Kupa almaz', '−30', '13 kupa', '−390'],
                ['Erkek almaz', '−60', '4 papaz, 4 vale', '−480'],
                ['Kız almaz', '−100', '4 kız', '−400'],
                ['Son iki', '−180', '2 el', '−360'],
                ['Rıfkı', '−320', 'Kupa papazı', '−320'],
                ['Koz', '+50', '13 el', '+650'],
              ]),
            ],
          },
          {
            id: 'saglama',
            title: 'Hesabı nasıl kontrol edersiniz?',
            blocks: [
              p('Altı ceza oyununun toplamı 2600 eksidir. Her biri iki kez oynanınca 5200 eksi eder. Sekiz koz oyunu da 5200 artı getirir. Bu yüzden oyun bitince dört oyuncunun puanları toplamı sıfır olmalıdır; sıfır değilse bir el yanlış yazılmıştır.'),
            ],
          },
          {
            id: 'kurallar',
            title: 'Ceza oyunlarında hangi kurallar geçerli?',
            blocks: [
              list(
                'Yere açılan renkten kartınız varsa onu atarsınız.',
                'O renkten kartınız yoksa ve elinizde o oyunun ceza kartı varsa ceza kartını atmanız gerekir.',
                'Rıfkı ve kupa almazda, daha önce kupa düşmeden kupayla çıkılmaz. Elinde yalnız kupa kalan bunun dışındadır.',
                'Yerde sizinkinden büyük kart varken elinizde o renkten ceza kartı varsa onu vermek zorundasınız.',
                'Koz oyununda o renk yoksa koz atmak zorunludur.',
              ),
              note('Ev kuralı: ceza kartını verme zorunluluğu ve oyun seçme sayıları masaya göre değişebilir.'),
            ],
          },
          {
            id: 'ornek',
            title: 'Örnek: kız almaz eli',
            blocks: [
              p('Kız almaz oyununda Ali iki kız, Derya bir kız, Efe bir kız aldı; Su hiç almadı. Ali −200, Derya −100, Efe −100, Su 0 yazar. Toplam −400 eder ve el tamamdır. Dört kız da çıktıysa kalan kartları oynamaya gerek yoktur.'),
            ],
          },
        ],
        faqs: [
          { question: 'King’de rıfkı kaç puan?', answer: 'Kupa papazını alan 320 eksi yazar.' },
          { question: 'King kaç el oynanır?', answer: 'Dört kişiyle 20 el oynanır: 12 ceza ve 8 koz.' },
          { question: 'King’de erkek almaz ne demek?', answer: 'Papaz ve valelerden kaçılan oyundur. Alınan her papaz ve her vale 60 eksi yazdırır.' },
          { question: 'King’i kim kazanır?', answer: 'Bütün eller bitince toplam puanı en yüksek olan kazanır.' },
        ],
      },
    ],
  },

  tavla: {
    name: 'Tavla',
    category: 'Masa Oyunları',
    variants: [],
    updated: '2026-12-31',
    links: [],
    sections: [
      {
        id: 'dizilis-ozeti',
        title: 'Tavla pulları nasıl dizilir?',
        blocks: [
          p('Haneleri kendi evinizin en iç köşesinden başlayıp 1’den 24’e sayın. Pullarınızı 24. haneye 2, 13. haneye 5, 8. haneye 3 ve 6. haneye 5 tane olacak şekilde dizin. Rakip aynısını kendi tarafından yapar.'),
        ],
      },
      {
        id: 'mars',
        title: 'Tavlada mars nedir, kaç sayılır?',
        blocks: [
          p('Rakip daha tek pul bile çıkaramadan bütün pullarınızı toplarsanız mars olur ve 2 sayı yazılır. Rakip en az bir pul çıkardıysa oyun 1 sayıdır. Maç çoğunlukla 5 sayıya oynanır.'),
        ],
      },
      {
        id: 'vur-kac',
        title: 'Tavlada vur kaç yasak mı?',
        blocks: [
          p('Yaygın Türk tavlası kuralında kendi evinizde bir pulu vurup aynı pulla aynı elde kaçamazsınız. Vuran pul orada kalır; isterseniz başka bir pulla üstünü kapatırsınız. Evinizin dışında vurup devam etmek serbesttir.'),
        ],
      },
    ],
    pages: [
      {
        slug: 'dizilis',
        label: 'Tavla dizilişi',
        seoTitle: 'Tavla Nasıl Dizilir? Pul Dizilişi, Kaç Pul',
        heading: 'Tavla nasıl dizilir?',
        description: 'Tavlada her oyuncu 15 pulu dört haneye dizer: 24’e 2, 13’e 5, 8’e 3, 6’ya 5. İki tarafın dizilişi, hareket yönü, kırık pul ve pul toplama anlatımı.',
        intro: 'Her oyuncunun 15 pulu dört haneye dizilir: rakibin evindeki en iç haneye 2, rakip tarafın dış köşesine 5, kendi dış alanınıza 3, kendi evinizin 6. hanesine 5 pul.',
        sections: [
          {
            id: 'tablo',
            title: 'Tavla dizilişi tablosu',
            blocks: [
              p('Haneler sizin evinizin en iç köşesinden sayılır: 1-6 sizin eviniz, 7-12 sizin dış alanınız, 13-18 rakibin dış alanı, 19-24 rakibin evidir.'),
              table('Başlangıç dizilişi (sizin sayımınızla)', ['Hane', 'Bölge', 'Kimin pulu', 'Kaç pul'], [
                ['1', 'Sizin ev', 'Rakip', '2'],
                ['6', 'Sizin ev', 'Siz', '5'],
                ['8', 'Sizin dış alan', 'Siz', '3'],
                ['12', 'Sizin dış alan', 'Rakip', '5'],
                ['13', 'Rakibin dış alanı', 'Siz', '5'],
                ['17', 'Rakibin dış alanı', 'Rakip', '3'],
                ['19', 'Rakibin evi', 'Rakip', '5'],
                ['24', 'Rakibin evi', 'Siz', '2'],
              ]),
              p('Doğru dizip dizmediğinizi karşıya bakarak anlayın: pullar karşılıklıdır. Sizin 5 pulunuzun tam karşısında rakibin de 5 pulu, 3 pulunuzun karşısında 3 pulu durur.'),
            ],
          },
          {
            id: 'yon',
            title: 'Pullar hangi yöne gider?',
            blocks: [
              p('24. haneden 1. haneye doğru, yani rakibin evinden kendi evinize oynarsınız. Rakip ters yönde ilerler. Bütün pullarınızı eve götürmek için başlangıçta toplam 167 hane yol vardır.'),
            ],
          },
          {
            id: 'baslangic',
            title: 'Oyuna kim başlar?',
            blocks: [
              p('İki oyuncu birer zar atar, büyük atan başlar. Yaygın kuralda başlayan oyuncu iki zarı yeniden atıp oynar. Zarlar aynı gelirse dört hamle yapılır: 3-3 atan dört kez üç hane oynar.'),
            ],
          },
          {
            id: 'kirik',
            title: 'Kırık pul nasıl girer?',
            blocks: [
              p('Vurulan pul ortadaki bölmeye konur. O pul rakibin evine girmeden başka pul oynayamazsınız. Zarın gösterdiği hanede rakibin iki ya da daha çok pulu varsa oraya giremezsiniz.'),
              table('Kırık pulun girme olasılığı', ['Rakibin evinde kapalı hane', '36 zarda kaçı girer', 'Olasılık'], [
                ['1', '35', '%97'],
                ['2', '32', '%89'],
                ['3', '27', '%75'],
                ['4', '20', '%56'],
                ['5', '11', '%31'],
                ['6', '0', '%0'],
              ]),
            ],
          },
          {
            id: 'toplama',
            title: 'Pul toplamaya ne zaman başlanır?',
            blocks: [
              p('15 pulun hepsi 1-6. hanelere gelince toplama başlar. Gelen zar kadar hanedeki pul çıkar. O hanede pul yoksa ve daha geride pulunuz varsa onu oynarsınız; geride pul kalmadıysa en uzaktaki pulu çıkarırsınız. Bu sırada pulunuz kırılırsa, o pul evinize dönene kadar toplama durur.'),
            ],
          },
        ],
        faqs: [
          { question: 'Tavlada kaç pul vardır?', answer: 'Her oyuncuda 15, toplam 30 pul vardır.' },
          { question: 'Tavlada kaç hane vardır?', answer: '24 hane vardır; altışarlı dört bölgeye ayrılır.' },
          { question: 'Tavlada 6. haneye kaç pul konur?', answer: 'Kendi evinizin 6. hanesine 5 pul konur.' },
        ],
      },
      {
        slug: 'zar-isimleri',
        label: 'Zar isimleri',
        seoTitle: 'Tavla Zar İsimleri: Şeş Beş, Dü Şeş, Hep Yek',
        heading: 'Tavla zar isimleri ve anlamları',
        description: 'Tavlada 6-5 şeş beş, 6-6 dü şeş, 1-1 hep yek, 2-2 dubara okunur. Yek, dü, se, cehar, penç, şeş ne demek, hangi zar yüzde kaç gelir? Tam liste burada.',
        intro: 'Tavla zarları Farsça sayılarla okunur: 1 yek, 2 dü, 3 se, 4 cehar, 5 penç, 6 şeş. Önce büyük zar söylenir: 6-5 şeş beş, 6-6 ise dü şeştir.',
        sections: [
          {
            id: 'sayilar',
            title: 'Farsça sayılar',
            blocks: [
              table('Zar sayılarının okunuşu', ['Zar', 'Okunuşu'], [
                ['1', 'Yek'], ['2', 'Dü'], ['3', 'Se'], ['4', 'Cehar'], ['5', 'Penç'], ['6', 'Şeş'],
              ]),
            ],
          },
          {
            id: 'ciftler',
            title: 'Çift zarların isimleri',
            blocks: [
              table('Çift zarlar', ['Zar', 'İsmi', 'Oynanan toplam'], [
                ['1-1', 'Hep yek', '4'],
                ['2-2', 'Dubara', '8'],
                ['3-3', 'Dü se', '12'],
                ['4-4', 'Dört cehar', '16'],
                ['5-5', 'Dü beş', '20'],
                ['6-6', 'Dü şeş', '24'],
              ]),
              p('Çift gelince zar dört kez oynandığı için toplam, iki zarın toplamının iki katıdır.'),
            ],
          },
          {
            id: 'karisik',
            title: 'Diğer zarların isimleri',
            blocks: [
              table('Farklı gelen zarlar', ['Zar', 'İsmi'], [
                ['6-5', 'Şeş beş'],
                ['6-4', 'Şeş cehar'],
                ['6-3', 'Şeş ü se'],
                ['6-2', 'Şeş ü dü'],
                ['6-1', 'Şeş yek'],
                ['5-4', 'Penç ü cehar'],
                ['5-3', 'Penç ü se'],
                ['5-2', 'Penç ü dü'],
                ['5-1', 'Penç ü yek'],
                ['4-3', 'Cehar ü se'],
                ['4-2', 'Cehar ü dü'],
                ['4-1', 'Cehar ü yek'],
                ['3-2', 'Se bai dü'],
                ['3-1', 'Se yek'],
                ['2-1', 'Dü yek'],
              ]),
              note('Söyleyiş yöreye göre değişir: 5-4 için “cehar ü penç”, 3-2 için “seba-i dü” diyenler de vardır.'),
            ],
          },
          {
            id: 'olasilik',
            title: 'Hangi zar ne sıklıkta gelir?',
            blocks: [
              p('İki zarda 36 olasılık vardır. Belirli bir çift, örneğin dü şeş, 36’da 1 gelir. Şeş beş gibi farklı bir zar 36’da 2, yani 18’de 1 gelir. Herhangi bir çift gelme olasılığı 6’da 1’dir.'),
              table('Açık pulun vurulma olasılığı (arada kapalı hane yoksa)', ['Rakibe uzaklık', '36 zarda kaçı vurur', 'Olasılık'], [
                ['1 hane', '11', '%31'],
                ['2 hane', '12', '%33'],
                ['3 hane', '14', '%39'],
                ['4 hane', '15', '%42'],
                ['5 hane', '15', '%42'],
                ['6 hane', '17', '%47'],
                ['7 hane', '6', '%17'],
                ['8 hane', '6', '%17'],
                ['9 hane', '5', '%14'],
                ['10 hane', '3', '%8'],
                ['11 hane', '2', '%6'],
                ['12 hane', '3', '%8'],
              ]),
              p('Pulunuzu açık bırakmak zorundaysanız rakibe ya çok yakın ya da 6 haneden uzak tutun.'),
            ],
          },
        ],
        faqs: [
          { question: 'Şeş beş kaç kaçtır?', answer: 'Şeş beş 6-5’tir. Şeş altı demektir.' },
          { question: 'Dubara kaç kaçtır?', answer: 'Dubara 2-2’dir ve dört kez iki hane oynanır.' },
          { question: 'Hep yek ne demek?', answer: 'İki zarın da 1 gelmesidir.' },
          { question: 'Dü şeş gelme olasılığı kaç?', answer: '36’da 1, yani yaklaşık yüzde 3’tür.' },
        ],
      },
    ],
  },
};

export function getGuide(slug) {
  return Object.prototype.hasOwnProperty.call(GAME_GUIDES, slug) ? GAME_GUIDES[slug] : null;
}

export function getGuidePage(slug, topic) {
  return getGuide(slug)?.pages.find((page) => page.slug === topic) || null;
}

export const guidePath = (slug, topic) => `/oyun/${slug}/${topic}`;

/** Bütün alt sayfalar: [{ gameSlug, page, path, updated }] */
export function allGuidePages() {
  return Object.entries(GAME_GUIDES).flatMap(([gameSlug, guide]) =>
    guide.pages.map((page) => ({ gameSlug, page, path: guidePath(gameSlug, page.slug), updated: guide.updated }))
  );
}

/**
 * Oyunun mini menüsü. Kendi rehberi varsa onun, bir türse (İhaleli Batak) ana oyunun sayfaları.
 * Rehberi olmayan oyunda null. current: açık alt sayfanın slug'ı, ana sayfada boş.
 */
export function guideNav(slug, current = '') {
  const own = getGuide(slug);
  const [hubSlug, guide] = own
    ? [slug, own]
    : Object.entries(GAME_GUIDES).find(([, item]) => item.variants.includes(slug)) || [];
  if (!guide) return null;
  const hub = `/oyun/${hubSlug}`;
  return {
    name: guide.name,
    items: [
      { to: hub, label: 'Kurallar', current: Boolean(own) && !current },
      ...guide.pages.map((page) => ({
        to: guidePath(hubSlug, page.slug),
        label: page.label,
        current: Boolean(own) && page.slug === current,
      })),
    ],
    relatedLabel: guide.variants.length ? 'Türler' : 'Benzer oyunlar',
    related: guide.links.map((link) => ({ ...link, current: link.to === `/oyun/${slug}` })),
  };
}
