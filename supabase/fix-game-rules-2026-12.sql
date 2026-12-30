-- Batak, 101 Okey, King ve Tavla rehberlerindeki yanlış ve eksik kuralları düzeltir.
-- Supabase > SQL Editor'de bir kez çalıştırılır. Başka oyuna dokunmaz; tekrar çalıştırmak zarar vermez.
-- Statik sayfalar build sırasında üretildiği için bu dosya deploy'dan ÖNCE çalıştırılmalı.
begin;

update public.games set
  rules = '[
  "Hazırlayın: 52 kartlık bir iskambil destesi ve 4 oyuncu gerekir. Puan yazmak için kağıt kalem ya da yazboz bulundurun.",
  "Dağıtın: Desteyi karıştırıp her oyuncuya 13’er kart verin. Dağıtan kişi her tur değişir.",
  "İhaleye girin: Sırayla herkes alacağını düşündüğü el sayısını söyler ya da pas der. İhale genelde 5’ten başlar, her teklif öncekinden yüksek olur. Herkes pas derse ihale 4’ten bir oyuncuya kalır.",
  "Koz seçin: En yüksek sayıyı söyleyen oyuncu koz rengini belirler. Kozun en küçük kartı bile diğer renklerin asını yener.",
  "Oynayın: İlk kartı ihaleyi alan atar. Herkes yere açılan renkten atmak ve elinde varsa yerdekini geçmek zorundadır. O renk yoksa koz atılır; koz da yoksa istenen kart atılır. En büyük kozu, koz yoksa açılan rengin en büyüğünü atan eli alır ve sonraki eli başlatır.",
  "Puanlayın: İhaleyi alan sözünü tutarsa söylediği sayı kadar artı yazar. Diğer oyuncular aldıkları her el için 1 puan alır. Oyun, belirlenen tur sayısı ya da hedef puan dolunca biter; toplamı en yüksek olan kazanır.",
  "Batma cezası: İhaleyi alan sözünü tutamazsa aldığı ele bakılmadan söylediği sayı kadar eksi yazar. Hiç el alamayan diğer oyuncu da yaygın kuralda ihale kadar eksi yazar."
]'::jsonb,
  tips = '[
  "Yeni Başlayanlar İçin: Elinizde yüksek değerde (As, Papaz, Kız) kartlar ve bolca koz varsa ihaleye girin. Rakibin attığı rengi takip etmeye çalışın ve elinizde o renkten yoksa yüksek kozları atmak yerine daha düşük değerdeki kartları feda etmeyi düşünün.",
  "Orta Seviye Strateji: Elinizdeki kozları dikkatli kullanın. Rakibin kozlarını saymaya çalışmak size avantaj sağlar. Eğer ihale sizde değilse, ihaleyi alan oyuncunun kozlarını bitirmeye veya yüksek kartlarını harcatmaya yönelik oynamak, onun ihalesini düşürmenize yardımcı olabilir.",
  "Yaygın hata: Kozları gereksiz yere erken harcamayın. Kart yükseltme zorunluluğu ve kozla ne zaman çıkılacağı masaya göre değişir; oyuna başlamadan netleştirin."
]'::jsonb,
  faq = '[
  {
    "question": "Batak''ta en az kaç ihale verilir?",
    "answer": "Yaygın kuralda ihale 5’ten başlar ve en yüksek teklifi veren alır. Herkes pas derse ihale 4’ten bir oyuncuya kalır."
  },
  {
    "question": "Batak''ta koz nedir?",
    "answer": "Koz, ihale sahibinin o tur için seçtiği renktir. Koz rengindeki kartlar diğer renklerin en yüksek kartlarını bile yener."
  },
  {
    "question": "Batak''ta renk tutmak zorunlu mu?",
    "answer": "Evet. Elinizde yere açılan renkten kart varsa o rengi atarsınız, daha büyüğü varsa yerdekini geçersiniz. O renk yoksa koz atılır; koz da yoksa istediğiniz kartı atarsınız."
  },
  {
    "question": "Batak''ta ihaleyi tutturamayınca ne olur?",
    "answer": "İhaleyi alan oyuncu söylediği kadar el alamazsa batar ve söylediği sayı kadar eksi puan yazar."
  }
]'::jsonb,
  updated_at = now()
where slug = 'batak';

update public.games set
  rules = '[
  "Hazırlayın: 106 taştan oluşan Okey takımını yüzleri kapalı şekilde masada karıştırıp 5''erli gruplar halinde dizin ve göstergeyi belirlemek için zar atın.",
  "Dağıtın: Dağıtanın sağındaki oyuncuya 22, diğer üç oyuncuya 21’er taş verin. Bir taş gösterge olarak açılır, kalan 20 taş çekilmek üzere ortada durur.",
  "Sırayı takip edin: Oyuna 22 taşı olan oyuncu sağındaki oyuncuya bir taş atarak başlasın; sonraki oyuncular sırayla ortadan taş çeksin veya solundaki oyuncunun attığı son taşı alsın.",
  "Masaya açın: Elinizdeki perlerin (aynı renk sıralı taşlar veya farklı renk aynı sayılar) toplam puanı en az 101 olduğunda ya da en az 5 çiftiniz varsa elinizi masaya indirin.",
  "Taş işleyin: Elinizi masaya açtıktan sonra, hem kendi açtığınız perlere hem de rakiplerin masaya açtığı perlere elinizdeki uygun taşları ekleyin.",
  "Bitirin: Elinizdeki tüm taşları masaya açıp veya işleyip son taşı ıstakadan dışarı atarak eli tamamlayın ve rakiplerinize elindeki taşların toplamı kadar ceza yazdırın.",
  "Ceza kurallarını uygulayın: Hatalı el açan, yerdeki pere uyan taşı atan ya da okeyi boşa atan oyuncunun hanesine 101 ceza yazın. El açamadan yakalanan oyuncu 202 yazar."
]'::jsonb,
  faq = '[
  {
    "question": "101 Okey''de el açmak için kaç puan gerekir?",
    "answer": "Elinizdeki perlerin toplam değeri en az 101 olduğunda elinizi masaya açabilirsiniz. Alternatif olarak en az 5 çiftiniz varsa da çiftten açabilirsiniz."
  },
  {
    "question": "101 Okey''de kaç taş dağıtılır?",
    "answer": "Oyuna başlayan oyuncu (dağıtanın sağındaki) 22, diğer üç oyuncu 21’er taş alır. Gösterge açıldıktan sonra ortada çekilecek 20 taş kalır."
  },
  {
    "question": "101 Okey''de yandan taş almak ne zaman serbest?",
    "answer": "Solunuzdaki oyuncunun attığı taşı yalnızca o tur elinizi masaya açacaksanız alabilirsiniz. Açmayacaksanız ortadan taş çekmeniz gerekir."
  },
  {
    "question": "101 Okey''de ceza puanı nasıl yazılır?",
    "answer": "El açmış oyuncu elinde kalan taşların toplamını, el açamamış oyuncu 202 ceza yazar. Okey atarak ya da çiftle bitilirse bu cezalar iki katına çıkar. Hatalı el açma ve okeyi boşa atma 101 cezadır."
  }
]'::jsonb,
  updated_at = now()
where slug = '101-okey';

update public.games set
  short_description = 'Dört kişiyle 20 el oynanan, ceza ellerinde kaçıp koz ellerinde el topladığınız iskambil oyunu.',
  description = 'King, dört kişiyle 52 kartlık desteyle oynanan bir iskambil oyunudur. Rıfkı adıyla da bilinir. Oyun 20 elden oluşur: 12 elde belirli kartları ya da elleri almamaya çalışırsınız, 8 elde ise koz seçilir ve olabildiğince çok el toplanır.

Her elin oyununu sırası gelen oyuncu seçer. Elinize göre doğru cezayı seçmek ve kozu güçlü bir ele saklamak oyunun asıl stratejisidir. Bütün eller bitince toplam puanı en yüksek olan kazanır.',
  rules = '[
  "Hazırlayın: 52 kartlık desteyle 4 kişi oynar. Her elde herkese 13 kart dağıtılır, toplam 20 el oynanır.",
  "Oyunu seçin: Sırası gelen oyuncu o elin oyununu söyler. Her oyuncu üç kez ceza, iki kez koz seçer. Aynı ceza oyunu bütün oyun boyunca en fazla iki kez seçilir.",
  "Kartı atın: Yere açılan renkten kartı olan o rengi atmak zorundadır. En büyük kartı atan eli alır ve sonraki eli başlatır.",
  "Ceza ellerinde kaçının: El almazda her el 50, kupa almazda her kupa 30, erkek almazda her papaz ve vale 60, kız almazda her kız 100, son ikide son iki elin her biri 180, rıfkıda kupa papazı 320 eksi yazar.",
  "Kupaya dikkat edin: Rıfkı ve kupa almaz oyunlarında, daha önce kupa düşmeden kupayla çıkılmaz.",
  "Koz elinde toplayın: Oyunu seçen kozu söyler. Açılan renkten kartı olmayan koz atar. Alınan her el 50 artı yazar.",
  "Bitirin: 20 el tamamlanınca puanlar toplanır. Toplamı en yüksek olan oyuncu kazanır."
]'::jsonb,
  updated_at = now()
where slug = 'king';

update public.games set
  short_description = 'İki kişinin 15’er pul ve iki zarla oynadığı, pullarını ilk toplayanın kazandığı masa oyunu.',
  description = 'Tavla, iki kişinin 24 haneli bir tahtada 15’er pul ve iki zarla oynadığı masa oyunudur. Zar şansı kadar pulları nereye koyduğunuz da sonucu belirler.

Amaç bütün pulları kendi evinize getirip rakipten önce toplamaktır. Yolda rakibin tek kalan pullarını kırabilir, art arda kapı alarak önünü kapatabilirsiniz.',
  rules = '[
  "Dizin: Her oyuncunun 15 pulu vardır. Kendi evinizden saydığınızda 24. haneye 2, 13. haneye 5, 8. haneye 3, 6. haneye 5 pul koyun.",
  "Başlayın: İki oyuncu birer zar atar, büyük atan başlar.",
  "Oynayın: Sırası gelen iki zar atar ve pullarını kendi evine doğru, zarların gösterdiği kadar ilerletir. İki zar ayrı pullara ya da aynı pula oynanabilir. Çift gelirse zar dört kez oynanır.",
  "Kapı alın: Bir hanede iki ya da daha çok pulunuz varsa rakip oraya giremez.",
  "Kırın: Rakibin tek pulunun olduğu haneye gelirseniz onu kırarsınız. Kırılan pul, rakibin evinden yeniden girmeden sahibi başka pul oynayamaz.",
  "Toplayın: 15 pulun hepsi kendi evinize gelince zarlara göre pulları tahtadan çıkarın.",
  "Kazanın: Bütün pullarını ilk toplayan kazanır ve 1 sayı alır. Rakip hiç pul toplayamadıysa mars olur ve 2 sayı yazılır."
]'::jsonb,
  updated_at = now()
where slug = 'tavla';

commit;

select slug, jsonb_array_length(rules) as kural_sayisi, updated_at from public.games
where slug in ('batak', '101-okey', 'king', 'tavla') order by slug;
