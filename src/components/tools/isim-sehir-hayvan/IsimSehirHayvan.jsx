import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { cleanRoomCode } from '../ui/room';
import { readStored } from '../ui/storage';
import { ISH_KEY } from '../ui/saved';
import IshHost from './IshHost';
import IshGuest from './IshGuest';
import IshYazdir from './IshYazdir';

/** Davet bağlantısıyla (?oda=KOD) gelen ya da lobide oda kodunu yazan misafirdir; diğer herkes kendi masasını kurar. */
export default function IsimSehirHayvan() {
  const [params, setParams] = useSearchParams();
  const [printing, setPrinting] = useState(null);
  const code = cleanRoomCode(params.get('oda'));
  const guest = code && readStored(ISH_KEY, null)?.room !== code;

  // ish-play: telefonda oyun ekranı doldurur, sayfanın geri kalanı gizlenir (toolkit.css)
  if (guest) {
    return (
      <div className="ish-play ish-play--guest">
        <IshGuest key={code} code={code} onLeave={() => setParams({}, { replace: true })} />
      </div>
    );
  }
  if (printing) return <IshYazdir categories={printing} onBack={() => setPrinting(null)} />;
  return <IshHost onPrint={setPrinting} onJoin={(oda) => setParams({ oda })} />;
}
