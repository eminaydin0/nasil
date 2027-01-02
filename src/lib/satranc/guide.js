/**
 * Satranç masasının metinleri. "Nasıl oynanır?" penceresi ve botlara giden statik sayfa buradan okur.
 * Ayrıntılı rehber veritabanındaki /oyun/satranc kaydıdır.
 */
export const PLAY_PATH = '/oyun/satranc/oyna';
export const GUIDE_PATH = '/oyun/satranc';

export const PLAY_SEO = {
  title: 'Satranç Oyna: 3D, Online ve Bilgisayara Karşı',
  description:
    'Satranç oyna: gerçekçi 3D tahtada bilgisayara karşı ya da arkadaşınla online. İndirme ve üyelik yok; taşların nasıl gittiğini oynarken öğretir.',
  keywords: 'satranç oyna, online satranç, 3d satranç, bilgisayara karşı satranç, arkadaşınla satranç, satranç öğren, ücretsiz satranç',
};

export const SHORT =
  'Gerçekçi üç boyutlu tahtada satranç. Bilgisayara karşı üç seviyede ya da bağlantı göndererek arkadaşınla online oynanır; Çifte Vezir, Piyon Savaşı gibi altı modu vardır ve yeni başlayana taşların nereye gidebildiğini gösterir.';

export const RULES = [
  'Amaç: Rakip şahı, kaçamayacağı biçimde tehdit etmek. Buna mat denir ve oyunu bitirir.',
  'Sıra: Beyaz başlar, oyuncular sırayla birer hamle yapar. Pas geçilmez.',
  'Piyon: Bir kare ileri gider, ilk hamlesinde iki kare de gidebilir. Taşı çaprazdan alır. Son sıraya varan piyon vezir, kale, fil ya da at olur.',
  'At: L çizer: iki kare düz, bir kare yana. Taşların üstünden atlayan tek taştır.',
  'Fil: Çapraz gider, istediği kadar. Hep aynı renk karede kalır.',
  'Kale: Düz gider: ileri, geri, sağa, sola, istediği kadar.',
  'Vezir: Hem düz hem çapraz, istediği kadar gider. En güçlü taştır.',
  'Şah: Her yöne bir kare gider. Tehdit edilen kareye giremez.',
  'Şah çekmek: Şahı tehdit edilen oyuncu hemen kurtulmak zorundadır: kaçar, araya taş koyar ya da tehdit eden taşı alır.',
  'Rok: Şah ve kale hiç oynamadıysa, araları boşsa ve şahın durduğu, geçtiği, vardığı kareler tehdit altında değilse şah kaleye doğru iki kare gider, kale yanına atlar.',
  'Geçerken alma: Rakip piyon iki kare ilerleyip senin piyonunun tam yanına gelirse, hemen sonraki hamlede onu bir kare ilerlemiş gibi çaprazdan alabilirsin.',
  'Modlar: Klasik oyunun yanında beş diziliş daha var. Piyon Savaşı şah ve sekiz piyonla, Çifte Vezir iki vezir ve sekiz piyonla, At Sürüsü dört at ve sekiz piyonla oynanır. Vezire Karşı Ordu’da vezir ve üç piyon, iki at ve sekiz piyona karşı savaşır. Karışık’ta arka sıra her oyunda yeniden dizilir. Kurallar hep aynıdır, yalnız klasik dışındaki modlarda rok yoktur.',
  'Avans: Klasik ve Karışık’ta bilgisayar kalesi ya da veziri eksik başlayabilir. Yeni öğrenen için oyunu dengeler.',
  'Beraberlik: Sırası gelenin şahı tehdit altında değil ama oynayacak hamlesi de yoksa (pat), aynı konum üç kez tekrarlanırsa, 50 hamle boyunca taş alınmaz ve piyon oynanmazsa ya da mat edecek taş kalmazsa oyun berabere biter.',
];
