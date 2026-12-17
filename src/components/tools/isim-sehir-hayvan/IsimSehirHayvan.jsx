import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { cleanRoomCode } from '../ui/room';
import { readStored } from '../ui/storage';
import { ISH_KEY } from '../ui/saved';
import IshHost from './IshHost';
import IshGuest from './IshGuest';
import IshYazdir from './IshYazdir';

/** Davet bağlantısıyla (?oda=KOD) gelen misafirdir; diğer herkes kendi masasını kurar. */
export default function IsimSehirHayvan() {
  const [params, setParams] = useSearchParams();
  const [printing, setPrinting] = useState(null);
  const code = cleanRoomCode(params.get('oda'));
  const guest = code && readStored(ISH_KEY, null)?.room !== code;

  if (guest) return <IshGuest key={code} code={code} onLeave={() => setParams({}, { replace: true })} />;
  if (printing) return <IshYazdir categories={printing} onBack={() => setPrinting(null)} />;
  return <IshHost onPrint={setPrinting} />;
}
