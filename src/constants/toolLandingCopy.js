/**
 * Araç sayfası altı: nasıl kullanılır, SSS ve ilgili rehberler.
 * Başlık seoMeta.toolTitle içinden gelir; buradaki seoTitle belge başlığı değildir.
 */

export const TOOL_LANDING = {
  '101-yazboz': {
    h2: 'Nasıl kullanılır?',
    paragraphs: [
      '101 masasında yazboz kâğıdı elden ele gezer, bir el yanlış işlenir, toplam tutmaz. Bu sayfa o kâğıdın yerine geçer. Oyuncu ya da takım adını yaz, el bitince “Eli yaz” düğmesine bas, puanları gir. Toplam kendi kendine gelir, önde olanın taşında taç durur. Her el listede kalır, satıra dokunup düzeltirsin.',
      'En çok kullanılan sayılar hazır düğmede. Eli bitiren için −101, okeyle bitiş için −202. Açamayan tek oyuncuya +202, eşli oyunda açamayan çifte +404. Oyun içi +101 cezası ayrı düğmede; el sayısını artırmaz. Masanın kendi cezası farklıysa kutuya elle yazılır, ± düğmesi sayıyı eksiye çevirir.',
      'Tekli ve eşli aynı tabloda durur. Eşlide iki kişi bir satırda toplanır, ceza ortak yazılır. “Skoru gruba at” düğmesi puan durumunu WhatsApp’a yazı ya da görsel olarak gönderir. Skor bu telefonda saklanır, sayfayı kapatıp açsan da oyun kaldığı yerden sürer.',
      'Kazanan en düşük toplamdır. Yüksek ceza yiyen geride kalır; −101 ve −202 toplamı aşağı çeker, artı cezalar yukarı. Düşmeli okey bu tabloya uymaz: orada puandan düşülür, bitiş 2 veya 4 puandır. Onun sayacı ayrı sayfadadır.',
      'El sayısı dolunca kazanan ekrana gelir. “Rövanş” aynı kadroyla yeni oyun açar ve kimin kaç oyun aldığını sayar. Kuralların açılış, işleme ve ceza dökümü 101 Okey rehberinde; 51’in eli daha kısadır, yazboz aynı mantıkla tutulur ama ceza cetveli o rehbere bakar.',
    ],
    steps: [
      'Oyuncu ya da takım adlarını yaz, el sayısını seç.',
      'El bitince “Eli yaz”a bas, cezaları gir.',
      'Oyun bitince sonucu WhatsApp grubuna at.',
    ],
    related: [
      { to: '/oyun/101-okey', label: '101 Okey nasıl oynanır' },
      { to: '/oyun/51-okey', label: '51 Okey kuralları' },
      { to: '/araclar/okey-sayaci', label: 'Düşmeli okey sayacı' },
    ],
    faqs: [
      {
        question: '101 yazboz nasıl tutulur?',
        answer:
          'Her el sonunda ceza puanını kutuya yaz. Bitiren için −101, okeyle bitiş için −202 kısayolu var. Toplam otomatik iner.',
      },
      {
        question: 'Eşli 101 ile tekli aynı tabloda mı?',
        answer:
          'Evet. Aynı yazbozda tek oyuncu veya eşli takım satırı açılır. Açamama cezası tekli +202, eşli +404 olarak hazırdır.',
      },
      {
        question: 'Uygulama indirmek gerekir mi?',
        answer: 'Hayır. Sayfa tarayıcıda açılır, ücretsizdir, hesap istemez.',
      },
      {
        question: '101 okeyde kim kazanır?',
        answer: 'En düşük toplam puana inen kazanır. Eksi puan öne geçirir, artı ceza geriye atar.',
      },
    ],
  },

  'okey-sayaci': {
    h2: 'Nasıl kullanılır?',
    paragraphs: [
      'Düşmeli okeyde herkes aynı sayıdan başlar, el bitince kaybedenlerden puan düşer, sıfırlanan çıkar. Kâğıtta “kaç kaldı” hesabı üçüncü elden sonra karışır. Sayaç başlangıç puanını tutar, sen yalnızca bu elin bitiş türünü seçersin.',
      'Önce isimleri yaz, başlangıcı ayarla. El bitince bitirenin taşına dokun. Masada 20 ile oynanıyorsa 20 kalsın; 30 veya 40’tan inen masalar kutudan değiştirir. Kazananın puanına dokunulmaz. Normal bitişte kaybedenlerden 2 düşer. Okey ya da çift ile bitişte kaybedenlerden 4 düşer. Kalan anında görünür.',
      'Sıfıra inen o partiden düşer. Eksiye zorlama yok; sayaç kalanı gösterir, masanın “sıfır olan biter” kuralı durur. Bir eli yanlış seçtiysen geri al ya da listedeki satıra dokunup düzelt. 101 cezası burada yok: −101, +202, açamama bu sayfanın işi değil.',
      'Telefonu masanın ortasına koymak yeterli. Dört kişi de aynı ekrana bakar, kimse kendi notunu tutmaz. Skor bu telefonda saklanır, sayfa kapansa da oyun kaldığı yerden açılır. Sonucu tek dokunuşla WhatsApp grubuna atarsın.',
      'Sayaç eli kimin dağıtacağını bilmez, taşı da dizmez. Perişan okeyde ceza hesabı düz okeyden farklıdır; bu sayfa ikisinde de yalnızca kalan puanı düşer. Taş dizme, okey gösterme ve bitişin ne sayıldığı düz okey ile perişan okey rehberlerinde.',
    ],
    steps: [
      'İsimleri yaz, başlangıç puanını seç.',
      'El bitince bitirenin taşına dokun, normal mi okeyle mi seç.',
      'Sıfıra inen çıkar, son kalan kazanır.',
    ],
    related: [
      { to: '/oyun/duz-okey', label: 'Düz Okey kuralları' },
      { to: '/oyun/perisan-okey', label: 'Perişan Okey nasıl oynanır' },
      { to: '/araclar/101-yazboz', label: '101 okey yazboz' },
    ],
    faqs: [
      {
        question: 'Okey sayacı ne işe yarar?',
        answer:
          'Düşmeli okeyde kalan puanı tutar. Normal bitişte kaybedenden 2, okey veya çift bitişte 4 puan düşer.',
      },
      {
        question: '101 okey ile aynı mı?',
        answer:
          'Hayır. Bu sayfa düşmeli okey içindir. 101 ceza yazbozu için 101 Okey Yazboz kullanılır.',
      },
      {
        question: 'Başlangıç puanını değiştirebilir miyim?',
        answer: 'Evet. 20, 30, 40 ya da masanın kendi sayısı kutudan seçilir.',
      },
      {
        question: 'Ücretsiz mi?',
        answer: 'Evet. Tarayıcıda açılır, kayıt gerekmez.',
      },
    ],
  },

  'batak-yazboz': {
    h2: 'Nasıl kullanılır?',
    paragraphs: [
      'Batak ve king masasında yazboz, alınan el ya da ceza hanesine yazılır, dört el sonra toplam zihinden tutulmaz. Bu tablo tur tur işler. İsimleri bir kez yazarsın; “Eli yaz” der, herkesin sayısını girersin. Toplam o anda çıkar.',
      'İhaleli batakta ihale tutan ile tutmayan aynı satırda durmaz: herkesin o elde yazdığı sayı kendi kutusuna gider. Gömmeli, eşli ve ihalesiz elde de aynı. King’de koz ve el puanı masanın kendi cetveline göredir; araç o cetveli ezbere dayatmaz, senin girdiğin sayıyı toplar. Eksi ceza varsa ± düğmesine bas. Düşük puanın kazandığı masada ayarı “en düşük puan”a çevir.',
      'Yanlış eli görürsen satırına dokun, sayıyı düzelt, toplam yeniden hesaplanır. Gece boyu kaç el oynandığı liste halinde kalır; “bu eli kim 3 yazdı?” sorusu kaybolmaz.',
      'Kağıt kalem hâlâ masada duruyorsa bu sayfa onun kopyasıdır, kural kitabının yerine geçmez. İhale sırası, gömme ve king’in koz hesabı ilgili rehberlerde. Burada yalnızca puan tutulur.',
      'Dört kişi tek telefona bakar. Biri “ben 7 aldım” der, kutuya 7 yazılır. Yazboz bu telefonda saklanır, sonuç WhatsApp’tan paylaşılır. İhaleyi kimin aldığı, kozun ne olduğu, gömmenin kaç el sayıldığı batak, ihaleli batak ve king sayfalarında ayrı ayrı yazılıdır. Yazboz o tartışmayı bitirmez, sadece yazılan sayıyı biriktirir.',
    ],
    steps: [
      'Oyuncu adlarını yaz.',
      'El bitince “Eli yaz”a bas, puanları gir.',
      'Oyun bitince sonucu gruba at.',
    ],
    related: [
      { to: '/oyun/batak', label: 'Batak nasıl oynanır' },
      { to: '/oyun/ihaleli-batak', label: 'İhaleli Batak kuralları' },
      { to: '/oyun/king', label: 'King kuralları' },
    ],
    faqs: [
      {
        question: 'Batak yazboz nasıl tutulur?',
        answer:
          'Her elin puanını yazıp kaydet. Toplam otomatik hesaplanır. Eksi ceza için ± düğmesi var.',
      },
      {
        question: 'King için kullanılır mı?',
        answer:
          'Evet. King, ihaleli, gömmeli ve eşli batakta tur bazlı yazboz olarak kullanılır. Puan cetvelini masa belirler.',
      },
      {
        question: 'Kaç kişi yazılır?',
        answer: 'İki ile altı kişi. Dört kişilik batak da, eşli oturum da aynı tabloda durur.',
      },
      {
        question: 'Ücretsiz mi?',
        answer: 'Evet. Tarayıcıda açılır, hesap gerekmez.',
      },
    ],
  },

  'takim-olusturucu': {
    h2: 'Nasıl kullanılır?',
    paragraphs: [
      'Kalabalık bir oyun gecesinde “kim kimle?” sorusu isim listesi bitene kadar sürer. İsimleri tek tek ekle ya da gruptan kopyaladığın listeyi yapıştır, kaç takım olacağını seç, dağıt. Liste karışır, kişiler takımlara olabildiğince eşit bölünür. Beğenmezsen aynı listeyle yeniden karıştırırsın; birini taşımak için adına, sonra yer değişeceği isme dokun.',
      'İki takım halı saha öncesi iş görür, üç dört takım da tabu veya vampir köylü masasını böler. Tek sayıda kişi varsa bir takım bir kişi fazla kalır; araç kimseyi dışarıda bırakmaz, fazlayı takımlardan birine koyar. Daha önce başka bir araçta oynayanların adları hazır çıkar, dokununca listeye girer.',
      'Takımlar WhatsApp grubuna tek dokunuşla gider. “Skor tutmaya başla” takımları skor tablosuna taşır. Diziliş, forma rengi veya saha şeması burada yok; onları isteyen halı saha sayfasına geçer. Tek bir isim çekilecekse kura sayfası daha kısa yoludur, bütün listeyi takıma bölmez.',
      'Tabu’da anlatan ile bilen aynı takıma düşer; vampir köylüde köylü ve vampir rolü bu bölmeden sonra ayrıca çekilir. Araç rol dağıtmaz, sadece oturan kişileri ayırır. Oyunun sırası, yasak kelime ve gece oylaması ilgili rehberde kalır. İsimde yazım hatası varsa dağıtmadan düzelt; karışan liste, yazdığın harfi esas alır.',
    ],
    steps: [
      'İsimleri ekle ya da listeyi yapıştır.',
      'Takım sayısını seç, takımları kur.',
      'Gruba at ya da skor tutmaya başla.',
    ],
    related: [
      { to: '/oyun/tabu', label: 'Tabu nasıl oynanır' },
      { to: '/oyun/vampir-koylu', label: 'Vampir Köylü kuralları' },
      { to: '/araclar/halisaha-takim-olusturucu', label: 'Halı saha dizilişi' },
    ],
    faqs: [
      {
        question: 'Takımlar nasıl bölünür?',
        answer:
          'Liste karıştırılır ve seçtiğin sayıda takıma bölünür. Kişi sayısı eşit bölünmüyorsa bir takım bir kişi fazla olur.',
      },
      {
        question: 'Aynı listeyle tekrar bölünebilir mi?',
        answer: 'Evet. Yeniden karıştır aynı isimlerle yeni bir dağılım verir.',
      },
      {
        question: 'Halı saha dizilişi de kurar mı?',
        answer:
          'Hayır. Bu sayfa yalnızca isimleri böler. Sahadaki yer için Halı Saha Takım Oluşturucu var.',
      },
      {
        question: 'Ücretsiz mi?',
        answer: 'Evet. Tarayıcıda çalışır, kayıt yok.',
      },
    ],
  },

  'halisaha-takim-olusturucu': {
    h2: 'Nasıl kullanılır?',
    paragraphs: [
      'Maç saatine on kala grupta hâlâ “takımları kim yazacak” yazışması döner. İsimleri kadroya ekle, saha formatını seç. 5v5’ten 11v11’e kadar aynı sayfa. Format değişince hazır dizilişler de değişir: 5v5’te 2-1-1 ve 1-2-1, 7v7’de 3-2-1, 11v11’de 4-4-2 ile 4-3-3 gibi duran taktikler listelenir.',
      'Diziliş seçilince isimler mevkilere oturur. Biri kaleci olmasın dersen oyuncuyu sürükleyip yerini değiştirirsin. Kaptanı işaretle, forma rengini seç. İki takım yan yana durur; eksik isim varsa kadro o kişi gelene kadar boş mevkiyle kalır, araç sahaya hayali oyuncu koymaz.',
      'PNG indir, gruba at. WhatsApp’ta uzun yazı yerine tek görsel gider. Yeniden bölmek istersen isimler durur, dağılım değişir. Bu sayfa futbol kuralı anlatmaz; ofsayt, penaltı veya hakem burada yok. Yalnızca o akşamın kadrosu ve dizilişi çıkar.',
      'Sadece “ikiye böl, şema istemem” dersen takım oluşturucu daha kısa. Tek isim, örneğin formayı kim getirecek, kura sayfasında çekilir.',
      'Eksik gelen olursa adını kadrodan çıkar, diziliş kalan isimlerle yeniden oturur. Yedek kulübede yazılmaz; yedek girecekse onu da listeye ekle, formatın istediği sayı dolsun. Maç bitince aynı grup Tabu açarsa o oyunun anlatma sırası ayrı sayfadadır, bu kadro oraya taşınmaz. PNG’de görünen ad, kutuya yazdığın addır.',
    ],
    steps: [
      'Oyuncu adlarını yaz, 5v5 ile 11v11 arasında format seç.',
      'Hazır dizilişi seç veya oyuncuyu sürükle.',
      'Kaptanı ve rengi belirle, PNG indir.',
    ],
    related: [
      { to: '/araclar/takim-olusturucu', label: 'Düz takım bölme' },
      { to: '/araclar/kura-cek', label: 'Tek isim kura' },
      { to: '/oyun/tabu', label: 'Maç sonrası Tabu' },
    ],
    faqs: [
      {
        question: 'Hangi saha formatları var?',
        answer:
          '5v5, 6v6, 7v7, 8v8, 9v9, 10v10 ve 11v11. Her formatın kendi hazır dizilişi vardır.',
      },
      {
        question: 'Oyuncunun yerini değiştirebilir miyim?',
        answer: 'Evet. Diziliş seçildikten sonra isim sürüklenerek başka mevkiye alınır.',
      },
      {
        question: 'Kadroyu nasıl paylaşırım?',
        answer: 'PNG indirilir ve mesaj grubuna atılır. Hesap açılmaz.',
      },
      {
        question: 'Ücretsiz mi?',
        answer: 'Evet. Tarayıcıda açılır, uygulama yok.',
      },
    ],
  },

  'karar-carki': {
    h2: 'Nasıl kullanılır?',
    paragraphs: [
      'İki seçenek arasında kalan masa “hadi sen seç” diye uzar. Seçenekleri tek tek yaz, çarkı çevir. Dilimlerden biri üstte kalır; o yazı o turun kararıdır. Liste sende: kim başlasın, hangi ceza, hangi kutu oyunu, çay mı kahve mi. Evet hayır, ne oynayalım, ceza, ne yiyelim gibi hazır çarklar da tek dokunuşla gelir.',
      'Kısa yaz. Uzun cümle dilime sığmaz, ekranda kırpılır. Aynı seçeneği iki kez yazarsan o dilim iki kez çıkar, olasılık artar; bunu bilerek kullan, kazara tekrar etme. Bir seçeneğe dokununca çarktan çıkar, kalanlar yeniden çizilir.',
      'Çevirme animasyonu biter bitmez sonuç yazısı durur. Beğenmezsen tekrar çevirirsin. Yazdığın liste bu telefonda saklanır, bir dahaki sefere hazır gelir. İsim listesinden tek kişi çekmek daha sade bir işse kura sayfası var. Zar üstü sayı lazımsa zar sayfası. Çark, üzerinde yazdığın sözcükler arasından birini seçer, sayı üretmez.',
      'Tabu’da anlatma sırası, vampir köylüde ilk konuşan, kutu oyununda başlangıç oyuncusu bu şekilde çıkar. Oyun kurallarının yerine geçmez; sıra bir kez belli olunca rehberdeki akışa dönersin.',
      'Çark durunca dilimin yazdığı sözcüğü yüksek sesle oku, itiraz “bir daha” ise yeniden çevir. Listeyi masada bir kişi tutsun; herkes kendi telefonundan ayrı çark açarsa iki farklı sonuç çıkar. Tabu’nun tur sayısı ve vampir köylünün gece gündüz sırası çarkta değil, o rehberlerde.',
    ],
    steps: [
      'Hazır çark seç ya da seçenekleri yaz.',
      'Ortadaki düğmeyle çevir.',
      'Okun altında kalan dilim kararındır.',
    ],
    related: [
      { to: '/oyun/tabu', label: 'Tabu nasıl oynanır' },
      { to: '/oyun/vampir-koylu', label: 'Vampir Köylü kuralları' },
      { to: '/araclar/kura-cek', label: 'İsimden kura çek' },
    ],
    faqs: [
      {
        question: 'Çarka ne yazılır?',
        answer:
          'O tur karar vereceğin sözcükler: isim, ceza, oyun adı. Hazır çarklardan birini seçip üstünde de değişiklik yapabilirsin.',
      },
      {
        question: 'Aynı seçenek iki kez yazılırsa?',
        answer: 'O sözcük iki dilim olur, çıkma şansı artar.',
      },
      {
        question: 'Sonuç saklanır mı?',
        answer: 'Liste bu telefonda saklanır. Sonuç ise yalnızca yeni çevirmeye kadar ekranda durur.',
      },
      {
        question: 'Ücretsiz mi?',
        answer: 'Evet. Tarayıcıda çalışır, hesap yok.',
      },
    ],
  },

  'kura-cek': {
    h2: 'Nasıl kullanılır?',
    paragraphs: [
      'Listeden bir kişi seçilecekse çark fazla gelir. İsimleri ekle ya da listeyi yapıştır, kura çek. Torbadan bir ad çıkar, ekrana gelir. Sınıfta nöbetçi, evde hesabı kim öder, oyunda kimi elemiş sayarsın: hepsi aynı düğme.',
      '“Çıkan bir daha çıkmasın” açıkken çekilen isim torbadan düşer, üstü çizili görünür. Kapatırsan aynı kişi yeniden çıkabilir. Tek seferde bir, iki, üç ya da beş isim çekilir. Aynı adı iki kez yazdıysan o kişi iki kez adaydır.',
      'Takıma bölmek bu sayfanın işi değil. On kişi ikiye ayrılacaksa takım oluşturucu listeyi böler. Sözcükler arasında dönen bir seçim istiyorsan karar çarkı dilim dilim gösterir. Kura tek bir ad söyler.',
      'Tabu ekibinin ilk anlatıcısı, vampir köylüde ortaya konan ilk isim bu şekilde belirlenir. Çekiliş bitince oyunun kendi sırası rehberdeki gibi yürür. Sonuç sıra numarasıyla listelenir, WhatsApp grubuna yazı ya da görsel olarak gider.',
      'Üç kişi “ben çekmeyeyim” derse o adları çekilişten önce sil. Kalan listeyle çek. Çıkan kişi itiraz ederse yeni çekiliş yeni bir addır, eskisi iptal sayılır, bunu masa söyler. Araç itirazı hatırlamaz. Yapıştırdığın listede isimler virgülle ya da alt alta ayrılmış olmalı. Çekilişten önce listeyi sesli okumak, eksik adı ortaya çıkarır. “Baştan başla” bütün isimleri torbaya geri koyar, liste bu telefonda saklanır.',
    ],
    steps: [
      'İsimleri ekle ya da listeyi yapıştır.',
      'Kurayı çek, çıkan torbadan düşsün.',
      'Sonucu gruba at.',
    ],
    related: [
      { to: '/oyun/tabu', label: 'Tabu nasıl oynanır' },
      { to: '/oyun/vampir-koylu', label: 'Vampir Köylü kuralları' },
      { to: '/araclar/takim-olusturucu', label: 'Takıma böl' },
    ],
    faqs: [
      {
        question: 'Çekilen isim listeden düşer mi?',
        answer: '“Çıkan bir daha çıkmasın” açıksa düşer. Kapatırsan aynı isim yeniden çıkabilir.',
      },
      {
        question: 'Kaç isim yazılır?',
        answer: 'En çok 60. İki kişi de olur, bütün sınıf da.',
      },
      {
        question: 'Takım da kurar mı?',
        answer: 'Hayır. İsim çeker. Takım bölmek için Takım Oluşturucu var.',
      },
      {
        question: 'Ücretsiz mi?',
        answer: 'Evet. Tarayıcıda açılır, kayıt gerekmez.',
      },
    ],
  },

  'zar-at': {
    h2: 'Nasıl kullanılır?',
    paragraphs: [
      'Tavla pulu durur, zar kaybolur. Birden altıya kadar zar seç, masaya dokun. Üst yüz ekranda kalır; toplam altta yazar, iki zarda çift gelirse ayrıca söyler. Animasyon bitmeden sonucu sayma, durunca oku.',
      'Kaç atış oldu diye tutmak için geçmiş altta birikir. Tavla’da kapı, mars hesabı burada yapılmaz; araç yalnızca zarı döndürür. Monopoly’de gittiğin kare, Jenga’da “kim çeker” sırası senin işin. Zar 1 ile 6 arasındadır, hileli yüz yok.',
      'Üç zarla oynanan oyunlar ya da beş zar isteyen oyunlar için sayıyı üstten değiştir. “Kim başlasın” için yüksek atan başlar kuralını masa koyar; sayfa yüksek olanı ilan etmez, sayıları gösterir.',
      'Karar sözcükler arasındaysa çark, tek isimse kura daha uygun. Zar, üstünde sayı olan oyunlar içindir. Telefonu masaya koy, herkes aynı atışı görsün.',
      'Tavla’da kapı açmak, pul kırmak ve mars saymak rehberdeki hesaptır; burası sadece 1–6 üretir. Monopoly’de çift atınca bir tur daha oynamak da oyunun kuralıdır, sayfa seni otomatik ilerletmez. İki zarı okur, kareyi sen sayarsın. Yüksek atan başlasın denirse sayıları yan yana koyun, kararı masa verir. Aynı sayı gelirse bir kez daha atın; sayfa beraberliği bozmaz. Son on bir atış, en yenisi başta olmak üzere altta durur. Zar sayısını değiştirince liste temizlenir.',
    ],
    steps: [
      'Kaç zar atacağını seç.',
      'Masaya dokun, zarlar yuvarlansın.',
      'Toplamı oku, önceki atışlar altta.',
    ],
    related: [
      { to: '/oyun/tavla', label: 'Tavla nasıl oynanır' },
      { to: '/oyun/monopoly', label: 'Monopoly kuralları' },
      { to: '/araclar/karar-carki', label: 'Sözcük seçmek için çark' },
    ],
    faqs: [
      {
        question: 'Çift zar atılır mı?',
        answer: 'Evet. Birden altıya kadar zar seçilir, sayılar ve toplam birlikte görünür.',
      },
      {
        question: 'Sonuçlar durur mu?',
        answer: 'O sayfa açıkken geçmiş altta kalır. Sayfa kapanınca silinir.',
      },
      {
        question: 'Tavla puanı da hesaplar mı?',
        answer: 'Hayır. Yalnızca zarı atar. Kapı ve mars tavla rehberindeki hesaptır.',
      },
      {
        question: 'Ücretsiz mi?',
        answer: 'Evet. Tarayıcıda çalışır, hesap yok.',
      },
    ],
  },

  'skor-tablosu': {
    h2: 'Nasıl kullanılır?',
    paragraphs: [
      'Her oyunun yazbozu ayrı kural ister. El puanı, ceza, artı eksi karışık bir gece varsa nötr bir tablo yeter. İsim ekle, kartındaki artı ve eksiyle puan ver ya da “Tur puanı yaz” ile herkesinkini bir kerede gir. Önde olanın kartında taç çıkar. Düşük puanın kazandığı oyunda başlarken “en düşük puan”ı seçersin.',
      '101 cezası, batak ihalesi, okeyde 2 ve 4 puan burada hazır düğme değildir. Onlar kendi sayfalarında. Bu tablo, kuralı masa koyduğu oyunlar içindir: UNO eli, Jenga dışı bir sayma, evdeki “on puana kim varır”. Sayıyı sen yazarsın.',
      'Yanlış basılan puan geri al düğmesiyle döner, eski tur satırına dokununca düzelir. Oyuncu eklemek oyunun ortasında da olur; yeni isim sıfırdan girer, eski turlar ona yazılmaz. Skor bu telefonda saklanır, sonuç WhatsApp grubuna atılır.',
      'Hangi sayının ne anlama geldiği oyunun rehberinde. Tablo yalnızca tutar. 101 veya batak oynuyorsan o yazboza geç, yoksa ceza kısayolları burada aranır da bulunmaz.',
      'UNO’da eli bitiren ile kartı elde kalanın puanı bu tabloya elle yazılır. Kart değerini sayfa bilmez; rehberdeki puana bakıp kutuya o sayıyı girersin. Gece birden fazla oyun değişirse isimler kalır, yeni oyun açarsın. Aynı kadroyla devam ediyorsan “Rövanş”a bas, kimin kaç oyun aldığını tablo sayar.',
    ],
    steps: [
      'Oyuncu adlarını ekle.',
      'Artı eksiyle ya da tur tur puan yaz.',
      'Oyunu bitir, sonucu gruba at.',
    ],
    related: [
      { to: '/oyun/uno', label: 'UNO nasıl oynanır' },
      { to: '/araclar/101-yazboz', label: '101 ceza yazbozu' },
      { to: '/araclar/batak-yazboz', label: 'Batak tur yazbozu' },
    ],
    faqs: [
      {
        question: 'Hangi oyunlarda kullanılır?',
        answer:
          'Puanı masanın kendisinin saydığı oyunlarda. 101, düşmeli okey ve batak için ayrı yazboz var.',
      },
      {
        question: 'Düşük puan kazanıyorsa?',
        answer: 'Başlarken “En düşük puan”ı seç. Taç ve sıralama ona göre değişir.',
      },
      {
        question: 'Skor kaydolur mu?',
        answer: 'Evet, bu telefonda. Sayfayı kapatıp açınca oyun kaldığı yerden sürer.',
      },
      {
        question: 'Ücretsiz mi?',
        answer: 'Evet. Tarayıcıda açılır, kayıt gerekmez.',
      },
    ],
  },

  tombala: {
    h2: 'Online tombala nasıl oynanır?',
    paragraphs: [
      'Yılbaşı gecesi tombala torbası kaybolur, kartlar yırtılır, hangi sayının çıktığını kimse hatırlamaz. Bu sayfada kart basmak gerekmez: “Kartları dağıt” dersin, kartlar ekrana gelir, torba aynı ekranda döner. Tek başınaysan karşına bilgisayar oyuncular oturur.',
      'Kalabalık masada herkes kendi telefonundan oynar. “Arkadaşlarını çağır” bir karekod ve beş harfli oda kodu verir. Karekodu okutan adını yazar, kartı telefonuna gelir. Torbayı masayı kuran çeker, çıkan sayı aynı anda herkesin ekranında görünür. Telefonu olmayanı “Bu telefondan” ile eklersin, kartı seninkinin yanında durur. Bir masaya 12 kişi oturur, kişi başı üç karta kadar dağıtılır.',
      'Her kartta 15 sayı vardır, üç satırın her birinde beşer sayı. Çıkan sayılar kartta kendiliğinden kapanır. İstersen “Çinkoyu herkes kendisi söylesin” ayarını aç; o zaman sayıya sen dokunursun, satır dolunca “Çinko!” dersin. Kart torbayla karşılaştırılır. Aynı sayıda çinko yapanlar ödülü paylaşır, söylemeyi unutan sırasını kaybedebilir.',
      'Sayı tek tek ya da otomatik çekilir, sesli okunur. Sayfa yenilense de oyun kaldığı yerden sürer. Elinizde kâğıt kart varsa “yalnız torba” ile sayı çekip 90’lık tahtadan takip edersiniz. Kart basmak isteyene A4’e on iki kart sığdıran yazdırma bölümü de duruyor. İlk sayı çıkmadan önce kartını beğenmeyen “Kartı değiştir” ile yenisini alır.',
    ],
    steps: [
      'Masayı kur, arkadaşlarını karekodla çağır.',
      'Kartları dağıt, sayıyı çek.',
      'Satır dolunca çinko, kart dolunca tombala.',
    ],
    related: [
      { to: '/oyun/tabu', label: 'Yılbaşında Tabu' },
      { to: '/oyun/sessiz-sinema', label: 'Sessiz Sinema kuralları' },
      { to: '/araclar/kura-cek', label: 'Hediye için kura çek' },
    ],
    faqs: [
      {
        question: 'Tombala kaç sayıyla oynanır?',
        answer: '1’den 90’a kadar. Her kartta 15 sayı vardır, her satırda beş sayı.',
      },
      {
        question: 'Çinko ne demek?',
        answer:
          'Kartın bir satırındaki beş sayının hepsi çıkınca birinci çinko olur. İkinci satır dolunca ikinci çinko, bütün kart dolunca tombala.',
      },
      {
        question: 'Tombala kartını nasıl yazdırırım?',
        answer:
          'Masa ekranının altında “Kart yazdır”a bas, kart sayısını seç. A4 sayfaya 12 kart sığar, PDF olarak da kaydedilir. Ekrandan oynamak için yazdırmak gerekmez.',
      },
      {
        question: 'Herkes kendi telefonundan oynayabilir mi?',
        answer:
          'Evet. Masayı kuran “Arkadaşlarını çağır” der, diğerleri karekodu okutur ya da bağlantıya dokunur. Uygulama ve üyelik gerekmez, internet gerekir.',
      },
      {
        question: 'Sesli okuma neden çalışmıyor?',
        answer:
          'Telefon sessizdeyse ses çıkmaz. Cihazda Türkçe ses yoksa sayı başka bir sesle okunabilir; bu tarayıcının ayarıdır.',
      },
      {
        question: 'Ücretsiz mi?',
        answer: 'Evet. Tarayıcıda çalışır, hesap açılmaz.',
      },
    ],
  },

  'isim-sehir-hayvan': {
    h2: 'İsim şehir hayvan online nasıl oynanır?',
    paragraphs: [
      'İsim şehir hayvan, harf çekilince herkesin o harfle başlayan bir isim, şehir, hayvan, bitki, eşya ve ülke yazdığı klasik kelime oyunudur. Bu sayfada online oynanır: uygulama indirmek de üye olmak da gerekmez. Masayı kuran bağlantıyı WhatsApp grubuna atar ya da karekodu gösterir. 12 kişiye kadar herkes kendi telefonundan katılır. Aynı salonda da oynanır, ayrı şehirlerden de.',
      'Harf rastgele çekilir ve aynı oyunda tekrar gelmez. Ğ ile J kapalı başlar. Cevap kâğıdı bütün telefonlarda aynı anda açılır. Bütün boşlukları dolduran “Stop! Bitirdim” der. Tur hemen bitmez, diğerlerinin kalan süresi yarıya iner. Tur süresi 60, 90, 120 ya da 180 saniye seçilir.',
      'Puanı sayfa mahalle kuralıyla hesaplar. Kimsenin yazmadığı cevap 10, başkasıyla aynı cevap 5 puan alır. Boş ya da yanlış bırakanın 10 puanı doğru yazanlara bölünür. İki kişi Ankara, biri Adana yazdıysa Adana yazan 20 alır. Cevaplar sözlükle ve yapay zekâyla kontrol edilir, uydurma kelime puan almaz. İtiraz olursa hakem masayı kurandır: cevaba dokunur, karar değişir.',
      'Sonuçlar kategori kategori açılır. Güldüren cevaba 😂 basılır. En çok güldüren cevap gecenin cevabı olur ve skorla birlikte gruba atılır. Başlıklar değiştirilebilir: meslek, ünlü, yemek, marka, film ya da kendi yazdığın bir başlık, en çok on tane. Kâğıtla oynamak isteyen boş oyun kâğıdını A4 yazdırır. Yılbaşı gecesi, bayram sofrası ve sınıf etkinliği için uygundur.',
    ],
    steps: [
      'Masayı kur, bağlantıyı gruba at ya da karekodu göster.',
      'Harf çekilsin, herkes kendi telefonuna yazsın.',
      'Stop de, puanı sayfa hesaplasın, gecenin cevabını seçin.',
    ],
    related: [
      { to: '/araclar/isim-sehir-hayvan/cevaplar', label: 'Harf harf isim şehir hayvan cevapları' },
      { to: '/oyun/adam-asmaca', label: 'Adam Asmaca nasıl oynanır' },
      { to: '/oyun/tabu', label: 'Tabu kuralları' },
      { to: '/oyun/sessiz-sinema', label: 'Sessiz Sinema kuralları' },
      { to: '/araclar/tombala', label: 'Yılbaşı tombalası' },
    ],
    faqs: [
      {
        question: 'İsim şehir hayvan online nasıl oynanır?',
        answer:
          'Masayı kuran “Arkadaşlarını çağır”a basar, bağlantıyı WhatsApp grubuna atar ya da karekodu gösterir. Katılan adını yazıp masaya oturur. Harf çekilince herkes cevabını kendi telefonuna yazar, süre bitince puan kendiliğinden hesaplanır.',
      },
      {
        question: 'Uygulama indirmem ya da üye olmam gerekir mi?',
        answer:
          'Hayır. Oyun tarayıcıda açılır, iPhone ve Android telefonlarda, tablette ve bilgisayarda çalışır. Hesap açılmaz, ücret alınmaz.',
      },
      {
        question: 'Kaç kişiyle oynanır? Farklı şehirlerden oynanır mı?',
        answer:
          'Bir masaya 12 kişi oturur. Herkesin internete bağlı olması yeter, aynı yerde olmanız gerekmez. Görüntülü konuşmada ya da ayrı şehirlerden oynayabilirsiniz.',
      },
      {
        question: 'İsim şehir hayvanda puanlama nasıl yapılır?',
        answer:
          'Her kategori ayrı puanlanır. Kimsenin yazmadığı cevap 10, başka biriyle aynı cevap 5 puan alır. Aynı yazanların kaybettiği 5’ler farklı yazana, boş ya da yanlış bırakanın 10’u doğru yazanlara eşit bölünür.',
      },
      {
        question: 'Uydurma ya da yanlış kelimeler nasıl ayıklanır?',
        answer:
          'Her cevap Türkçe kelime ve yer adı listelerinden, gerekirse yapay zekâyla kontrol edilir. Harfe uymayan ya da gerçek olmayan cevap puan almaz. Karar masayı kuranın elindedir: cevaba dokunursa kabul eder ya da siler.',
      },
      {
        question: 'Hangi kategoriler var, kendi kategorimi ekleyebilir miyim?',
        answer:
          'İsim, şehir, hayvan, bitki, eşya ve ülke hazır gelir. Ayarlardan meslek, ünlü, yemek, renk, marka, film, spor, nehir ya da dağ eklenir. Kendi başlığını da yazabilirsin. Bir oyunda en çok on kategori olur.',
      },
      {
        question: 'Hangi harfler çıkmaz?',
        answer:
          'Ğ ile kelime başlamadığı, J ile de çok az kelime olduğu için ikisi varsayılan olarak kapalıdır. Ayarlardan istediğin harfi açıp kapatabilirsin. Çıkan harf aynı oyunda bir daha gelmez.',
      },
      {
        question: 'Gecenin cevabı nedir?',
        answer:
          'Sonuçlar açılırken herkes başkasının cevabına 😂 basabilir. Her turun en çok güldüren cevabı saklanır, oyun sonunda en çok güldüren cevap kazananın yanında gecenin cevabı olarak çıkar ve paylaşım görseline eklenir.',
      },
      {
        question: 'İsim şehir hayvan kâğıdını nasıl yazdırırım?',
        answer:
          '“Kâğıda yazalım”ı seçip “Boş oyun kâğıdı yazdır”a bas, satır ve kişi sayısını seç. Kâğıt seçtiğin başlıklarla A4 yatay çıkar, PDF olarak da kaydedilir. Bu modda sayfa harfi çeker, süreyi tutar ve puanları toplar.',
      },
    ],
  },

  'sessiz-sinema': {
    h2: 'Sessiz sinema kelime üretici nasıl kullanılır?',
    paragraphs: [
      'Sessiz sinemada en uzun süren iş, karşı takıma ne anlatılacağını bulmaktır. Biri kulağa fısıldar, öteki duyar, oyun bozulur. Bu sayfa kartı anlatıcıya gizlice gösterir, süreyi tutar ve takım puanlarını yazar.',
      'Sıra hangi takımdaysa o takımın anlatıcısı telefonu alır ve “Kartı gör” düğmesine basar. Ekranda kategori, ad ve kelime sayısı çıkar. Beğenmezse “Başka kart” ile değiştirir. Hazır olunca “Süreyi başlat” der; kart ekrandan saklanır, geri sayım başlar. Takım doğru tahmin ederse “Bildiler” düğmesi bir puan yazar. Süre dolarsa telefon öter, puan verilmez. Her turdan sonra sıra diğer takıma geçer.',
      'Kartlar altı kategoriden gelir: film, dizi, kitap, şarkı, çizgi film ve atasözü. Babam ve Oğlum, Avrupa Yakası, Suç ve Ceza, Şımarık gibi herkesin bildiği adlar seçildi. Çocuklu masada çizgi film kategorisini açmak yeter. Çıkan kart aynı oyunda tekrar gelmez. Süre 60 saniyeden 3 dakikaya kadar ayarlanır; iki ile dört takım oynar.',
      'Anlatırken konuşmak, dudakla kelime söylemek ve bir şeye işaret edip harf göstermek yasaktır. Önce kategori işareti yapılır: film için kamera çevirme, kitap için açılan eller, şarkı için mikrofon. Sonra kelime sayısı parmakla gösterilir. Takım tahmini sesli söyler; doğru ad söylenince anlatıcı onaylar ve düğmeye basar. Ayrıntılı kurallar oyun rehberinde.',
    ],
    steps: [
      'Takımları ve kart türlerini seç.',
      'Anlatıcı kartı görsün, süreyi başlatsın.',
      'Bilen takıma puanı yaz, sırayı geçir.',
    ],
    related: [
      { to: '/oyun/sessiz-sinema', label: 'Sessiz Sinema kuralları' },
      { to: '/oyun/tabu', label: 'Tabu nasıl oynanır' },
      { to: '/araclar/takim-olusturucu', label: 'Takımları rastgele kur' },
    ],
    faqs: [
      {
        question: 'Sessiz sinemada hangi kategoriler var?',
        answer: 'Film, dizi, kitap, şarkı, çizgi film ve atasözü. İstediğin kategorileri açıp kapatabilirsin.',
      },
      {
        question: 'Aynı kart tekrar çıkar mı?',
        answer:
          'Hayır. Çıkan kart o oyunda bir daha gelmez. Seçili kategorilerde kart bitince deste kendiliğinden yeniden karışır.',
      },
      {
        question: 'Puan nasıl hesaplanır?',
        answer: 'Süre bitmeden bilinen her kart takıma 1 puan yazar. Süre dolarsa ya da pas geçilirse puan yazılmaz.',
      },
      {
        question: 'Ücretsiz mi?',
        answer: 'Evet. Tarayıcıda çalışır, hesap açılmaz. Skor bu cihazda saklanır.',
      },
    ],
  },
};

export const TOOLS_HUB_FAQS = [
  {
    question: 'Kuralı Ne? oyun araçları ücretsiz mi?',
    answer:
      'Evet. Yazboz, sayaç, tombala, isim şehir hayvan, sessiz sinema, takım, çark, kura, zar ve skor tablosu tarayıcıda açılır. Hesap gerekmez.',
  },
  {
    question: '101 yazboz ile okey sayacı aynı mı?',
    answer:
      'Hayır. 101 yazboz ceza puanı tutar. Okey sayacı düşmeli okeyde kalan puanı düşer.',
  },
  {
    question: 'Halı saha kadrosu paylaşılır mı?',
    answer: 'Evet. Diziliş PNG olarak inder, mesaj grubuna atılır.',
  },
  {
    question: 'Arkadaşlarımla ayrı telefonlardan oynayabilir miyim?',
    answer:
      'Tombala ve isim şehir hayvanda evet. Masayı kuran karekodu gösterir, herkes kendi telefonundan katılır. Diğer araçlar tek telefondan kullanılır.',
  },
  {
    question: 'Uygulama indirmek gerekir mi?',
    answer:
      'Hayır. Araçlar tarayıcıda çalışır. 101 yazbozu istersen “Telefona ekle” ile ana ekrana koyarsın, uygulama gibi açılır.',
  },
];
