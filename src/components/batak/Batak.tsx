import { useSearchParams } from 'react-router-dom';
import { useMasa } from '../tools/ui/masa.js';
import { cleanRoomCode } from '../tools/ui/room.js';
import { BATAK_KEY } from '../tools/ui/saved.js';
import { readStored } from '../tools/ui/storage.js';
import '../tools/ui/toolkit.css';
import css from '../dost-kazigi/DostKazigi.module.css';
import { unlock } from '../dost-kazigi/sound';
import Guest from './Guest';
import Host from './Host';

// Google Fonts gereken alfabeyi (latin-ext: ş ğ ı İ) kendi seçip indirir
const FONTS = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@800&family=Figtree:wght@400;500;600&display=swap';

/** Davet bağlantısıyla (?oda=KOD) gelen ya da kodu yazan misafirdir; diğer herkes kendi masasını kurar. */
export default function Batak() {
  const [params, setParams] = useSearchParams();
  const masa = useMasa();
  const code = masa?.code ?? cleanRoomCode(params.get('oda'));
  const guest = masa ? !masa.host : code && readStored(BATAK_KEY, null)?.room !== code;
  return (
    <div className={`tk-page ${css.room}`} onPointerDown={unlock} onPointerUp={unlock} onKeyDown={unlock}>
      <link rel="stylesheet" href={FONTS} />
      {guest ? <Guest key={code} code={code} onLeave={masa?.leave ?? (() => setParams({}, { replace: true }))} /> : <Host onJoin={(oda) => setParams({ oda })} />}
    </div>
  );
}
