-- Ana sayfa carousel'i: yazı, düğme ve bağlantı, slaytın görselindeki oyuna uysun.
-- Supabase > SQL Editor'da bir kez çalıştırın. Görsellere ve sıraya dokunmaz.

begin;

-- 1) Samuray ve kale görseli → Ghost of Tsushima
update carousel_slides set
  badge = 'KONSOL OYUNLARI',
  title = 'Ghost of Tsushima',
  description = '1274''te Moğol istilasına uğrayan Tsushima Adası''nda samuray Jin Sakai olarak direnişi başlat.',
  button_text = 'Rehberi aç',
  button_link = '/oyun/ghost-of-tsushima'
where id = 'e46ab9d3-ec33-4cdf-af5e-33d445b7817d';

-- 2) Atlı kovboy görseli → Red Dead Redemption 2
update carousel_slides set
  badge = 'PC OYUNLARI',
  title = 'Red Dead Redemption 2',
  description = '1899 Amerika''sında kanun kaçağı Arthur Morgan''ın hikâyesi. Avlan, soygun yap, çeteni ayakta tut.',
  button_text = 'Rehberi aç',
  button_link = '/oyun/red-dead-redemption-2'
where id = '4952fce3-0d06-4955-9022-625d6b20695d';

-- 3) Sahil, palmiye ve araba görseli → GTA V
update carousel_slides set
  badge = 'PC OYUNLARI',
  title = 'Grand Theft Auto V',
  description = 'Los Santos''ta tek başına ya da arkadaşlarınla aksiyon dolu görevlere çık.',
  button_text = 'Rehberi aç',
  button_link = '/oyun/gta-v'
where id = 'd71bead2-ffc3-4c63-a4c3-5888c6107c24';

-- 4) GTA VI: yazı doğru, bağlantı yanlışlıkla GTA V'e gidiyordu
update carousel_slides set
  button_link = '/oyun/grand-theft-auto-vi'
where id = '34cdaf14-34ce-40c8-baa4-1a82da7fc86a';

commit;

select order_index, title, button_text, button_link from carousel_slides order by order_index;
