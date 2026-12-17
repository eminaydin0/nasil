import { useState } from 'react';
import { Smartphone } from 'lucide-react';
import { isIOS, promptInstall, useInstall } from '../../../lib/install';
import { Sheet } from './kit';

/** Yazbozu telefona uygulama gibi ekler. Zaten ekliyse hiç görünmez. */
export default function InstallButton({ className = 'tk-btn' }) {
  const install = useInstall();
  const [help, setHelp] = useState(false);
  if (install === 'installed') return null;

  return (
    <>
      <button type="button" className={className} onClick={() => (install === 'prompt' ? promptInstall() : setHelp(true))}>
        <Smartphone size={18} aria-hidden />
        Telefona ekle
      </button>
      {help ? (
        <Sheet title="Telefona ekle" onClose={() => setHelp(false)}>
          <ol className="tk-steps" style={{ gridTemplateColumns: '1fr', marginTop: 0 }}>
            {(isIOS()
              ? ['Safari’de alttaki Paylaş düğmesine bas.', '“Ana Ekrana Ekle”yi seç.', 'Sağ üstten “Ekle” de.']
              : ['Tarayıcının sağ üstündeki üç noktaya bas.', '“Ana ekrana ekle” ya da “Uygulamayı yükle”yi seç.', 'Onayla, simge ana ekrana gelir.']
            ).map((step, i) => (
              <li key={step}>
                <span className="tk-tile">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </Sheet>
      ) : null}
    </>
  );
}
