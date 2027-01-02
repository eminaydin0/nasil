import { useSearchParams } from 'react-router-dom';
import { unlock } from '../dost-kazigi/sound';
import { cleanRoomCode } from '../tools/ui/room';
import { MASA_KEY } from '../tools/ui/saved';
import { readStored } from '../tools/ui/storage';
import '../tools/ui/toolkit.css';
import MasaGuest from './MasaGuest';
import MasaHost from './MasaHost';

const FONTS = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@800&family=Figtree:wght@400;500;600&display=swap';

/** Davet bağlantısıyla (?oda=KOD) gelen misafirdir; diğer herkes kendi masasını kurar ya da kaldığı masayı açar. */
export default function Masa() {
  const [params, setParams] = useSearchParams();
  const code = cleanRoomCode(params.get('oda'));
  const guest = code && readStored(MASA_KEY, null)?.code !== code;
  return (
    <div onPointerDown={unlock} onPointerUp={unlock} onKeyDown={unlock}>
      <link rel="stylesheet" href={FONTS} />
      {guest ? <MasaGuest key={code} code={code} onLeave={() => setParams({}, { replace: true })} /> : <MasaHost onJoin={(oda) => setParams({ oda })} />}
    </div>
  );
}
