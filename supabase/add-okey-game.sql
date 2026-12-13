-- /oyun/okey — "okey nasıl oynanır" aramasının ana sayfası
-- Supabase SQL Editor'de bir kez çalıştırın. Kayıt zaten varsa dokunmaz.
-- Türlerin (Düz, 101, 51, Perişan) ortak kurallarını anlatır; tür sayfalarının kopyası değildir.
-- image boş: kapak /api/og ile üretilir. Özel kapak yüklenince admin panelden değiştirin.

INSERT INTO games (
  slug, name, category, players, difficulty, image,
  short_description, description, rules, tips, play_time_minutes, faq
) VALUES (
  'okey',
  'Okey',
  'Masa Oyunları',
  '2-4 kişi',
  'Kolay',
  '',
  $t$Okey, 106 taşla oynanan ve elinizdeki 14 taşı seri, grup ya da çiftlere dizip ilk bitirmeye çalıştığınız 2-4 kişilik masa oyunudur.$t$,
  $t$Okey, Türkiye'nin en çok oynanan taş oyunudur. Dört renkte 1'den 13'e kadar numaralı ikişer taş ve iki sahte okeyle, yani toplam 106 taşla oynanır. Her oyuncu ıstakasındaki taşları aynı renkten ardışık sayılara (seri) ya da farklı renklerden aynı sayıya (grup) dizer; elindeki 14 taşın tamamını ilk dizen eli kazanır. Her elde açılan gösterge taşı, joker görevi gören okey taşını belirler. Bu sayfa bütün okey türlerinde geçerli olan temel kuralları anlatır. Düz Okey bu kuralların en yalın halidir; 101 Okey ve 51 Okey'de taşlar belirli bir sayıya ulaşınca masaya açılır, Perişan Okey'de ise açılan gruplara taş işlenir. Puanlama ve cezalar masadan masaya değiştiği için oyuna başlamadan önce ev kurallarında anlaşmak iyi olur.$t$,
  $j$[
    "Taşları tanıyın: Kırmızı, sarı, mavi ve siyah renklerde 1'den 13'e kadar ikişer taş ile 2 sahte okey vardır; toplam 106 taş.",
    "Dağıtın: Taşları kapalı karıştırın; dağıtan oyuncunun sağındaki oyuncuya 15, diğer oyunculara 14'er taş verin.",
    "Okeyi belirleyin: Açılan gösterge taşının aynı renkteki bir büyüğü okey olur ve her taşın yerine geçer. Gösterge 13 ise okey 1'dir.",
    "Sahte okeyi kullanın: Sahte okey joker değildir; yalnızca o elde okey olan taşın kendi rengi ve sayısı yerine konur.",
    "Başlayın: 15 taşı olan oyuncu çekmeden bir taş atar; oyun saat yönünün tersine, sağdaki oyuncuyla devam eder.",
    "Sırayla oynayın: Sıranız gelince ya solunuzdaki oyuncunun attığı taşı ya da ortadan kapalı bir taş alın, sonra bir taş atın.",
    "Per yapın: Aynı renkten en az 3 ardışık taş seri, farklı renklerden aynı sayıda 3 ya da 4 taş grup sayılır.",
    "1'e dikkat edin: 1 taşı 1-2-3 ya da 12-13-1 serisinde kullanılır; 13-1-2 geçerli değildir.",
    "Bitin: 14 taşınızın hepsi perlere girince 15. taşı ortaya kapalı koyup elinizi açın. Yedi çift taşla da bitebilirsiniz.",
    "Puanlayın: Yaygın düz okey sayımında herkes 20 puanla başlar; normal bitiş diğer oyunculardan 2, okey atarak ya da çifte bitiş 4 puan düşürür."
  ]$j$::jsonb,
  $j$[
    "Yeni başlayanlar için: Taşları ıstakada renge ve sayıya göre dizin; iki ayrı pere girebilen taşları ortada tutun.",
    "Okeyi saklayın: Okey taşını erkenden bir pere bağlamayın, en son eksiğinizi kapatmak için elde tutun.",
    "Atılan taşları izleyin: Sağınızdaki oyuncunun aldığı taşları takip edin ve onun işine yarayacak taşı atmamaya çalışın.",
    "Çifte erken karar verin: Elinizde dört ya da beş çift varsa çifte gitmeyi düşünün; kararı geciktirmek ıstakayı karıştırır.",
    "Ev kuralı uyarısı: Gösterge puanı, okey atma ve ceza sayımı masaya göre değişir; ilk elden önce anlaşın."
  ]$j$::jsonb,
  30,
  $j$[
    {"question": "Okey kaç taşla oynanır?", "answer": "Okey 106 taşla oynanır: dört renkte 1'den 13'e kadar ikişer taş, yani 104 sayı taşı ve 2 sahte okey."},
    {"question": "Okey taşı nasıl belirlenir?", "answer": "Dağıtımda bir gösterge taşı açılır. Göstergenin aynı renkteki bir büyüğü o elin okeyi olur ve her taşın yerine kullanılabilir. Gösterge 13 ise okey aynı rengin 1'idir."},
    {"question": "Okeyde kaç taş dağıtılır?", "answer": "Dağıtan oyuncunun sağındaki oyuncu 15, diğer oyuncular 14 taş alır. 15 taşı olan oyuncu çekmeden bir taş atarak oyunu başlatır."},
    {"question": "Okey kaç kişiyle oynanır?", "answer": "Okey en iyi dört kişiyle oynanır; iki ya da üç kişiyle de oynanabilir. Dört kişilik oyunda karşılıklı oturanlar eş olabilir."},
    {"question": "Düz okey ile 101 okey arasındaki fark nedir?", "answer": "Düz okeyde taşlar el bitene kadar ıstakada kalır. 101 okeyde perlerinizin toplamı 101'e ulaşınca taşları masaya açarsınız ve sonraki turlarda açılan perlere taş işleyebilirsiniz."}
  ]$j$::jsonb
)
ON CONFLICT (slug) DO NOTHING;
