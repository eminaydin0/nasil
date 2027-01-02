import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMasa } from '../ui/masa';
import { cleanRoomCode } from '../ui/room';
import { readStored } from '../ui/storage';
import { TOMBALA_KEY } from '../ui/saved';
import TombalaHost from './TombalaHost';
import TombalaGuest from './TombalaGuest';
import TombalaKartYazdir from './TombalaKartYazdir';

/** Davet bağlantısıyla (?oda=KOD) gelen misafirdir; diğer herkes kendi masasını kurar. */
export default function Tombala() {
  const [params, setParams] = useSearchParams();
  const [printing, setPrinting] = useState(false);
  const masa = useMasa();
  const code = masa?.code ?? cleanRoomCode(params.get('oda'));
  const guest = masa ? !masa.host : code && readStored(TOMBALA_KEY, null)?.room !== code;

  if (guest) return <TombalaGuest key={code} code={code} onLeave={masa?.leave ?? (() => setParams({}, { replace: true }))} />;
  if (printing) return <TombalaKartYazdir onBack={() => setPrinting(false)} />;
  return <TombalaHost onPrint={() => setPrinting(true)} />;
}
