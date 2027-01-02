import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { Copy, MessageCircle } from 'lucide-react';
import { MASA_PATH } from '../../../lib/masa';
import { useMasa } from './masa';
import { trackEvent } from '../../../utils/analytics';

/** Oda daveti: kod, karekod ve WhatsApp bağlantısı. Bağlantılar kanala göre utm etiketli. */
export default function RoomInvite({ code, path, game }) {
  const masa = useMasa();
  const [copied, setCopied] = useState(false);
  const invite = (source) => `${window.location.origin}${masa ? MASA_PATH : path}?oda=${code}&utm_source=${source}&utm_medium=davet`;
  const link = invite('link');
  const qrLink = invite('qr');
  const svg = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(qrLink);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }, [qrLink]);

  return (
    <div className="tk-room">
      <div className="tk-qr" role="img" aria-label="Odaya katılma karekodu" dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="tk-note">Kamerayla okut ya da kodu yaz:</p>
      <div className="tk-room-code" aria-label={`Oda kodu ${code.split('').join(' ')}`}>
        {code.split('').map((char, i) => (
          <span key={i} className="tk-tile" aria-hidden>
            {char}
          </span>
        ))}
      </div>
      <a
        className="tk-btn tk-btn--wa tk-btn--block"
        href={`https://wa.me/?text=${encodeURIComponent(`${masa ? 'Masayı kurdum, gel!' : `${game} oynuyoruz, gel!`} Kurulum yok: bağlantıya dokun, adını yaz, 10 saniyede masadasın.\n${invite('whatsapp')}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackEvent('room_invite', masa ? 'masa' : game, 'whatsapp')}
      >
        <MessageCircle size={18} aria-hidden />
        WhatsApp’tan çağır
      </a>
      <button
        type="button"
        className="tk-btn tk-btn--quiet tk-btn--block"
        onClick={() => {
          trackEvent('room_invite', masa ? 'masa' : game, 'link');
          navigator.clipboard.writeText(link).then(() => setCopied(true), () => {});
        }}
      >
        <Copy size={17} aria-hidden />
        {copied ? 'Bağlantı kopyalandı' : 'Bağlantıyı kopyala'}
      </button>
    </div>
  );
}
