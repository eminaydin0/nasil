import { useEffect } from 'react';
import ToolLayout from '../../components/layout/ToolLayout';
import Scorepad from '../../components/tools/scorepad/Scorepad';

export default function Okey101Page() {
  // Siteden gezerek gelen de telefona "101 Yazboz" olarak eklesin (doğrudan açılışta HTML'de hazır)
  useEffect(() => {
    const link = document.querySelector('link[rel="manifest"]');
    const title = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    link?.setAttribute('href', '/manifest-101.json');
    title?.setAttribute('content', '101 Yazboz');
    return () => {
      link?.setAttribute('href', '/manifest.json');
      title?.setAttribute('content', 'Kuralı Ne?');
    };
  }, []);

  return (
    <ToolLayout
      slug="101-yazboz"
      title="101 Okey Yazboz"
      description="Tekli ya da eşli 101 yazbozu. Hazır ceza düğmeleri, otomatik toplam ve skoru WhatsApp’tan paylaşma."
    >
      <Scorepad variant="101" />
    </ToolLayout>
  );
}
