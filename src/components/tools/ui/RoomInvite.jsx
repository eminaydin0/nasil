import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { Copy, MessageCircle } from 'lucide-react';

/** Oda daveti: kod, karekod ve WhatsApp bağlantısı. */
export default function RoomInvite({ code, path, game }) {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}${path}?oda=${code}`;
  const svg = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(link);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }, [link]);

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
        href={`https://wa.me/?text=${encodeURIComponent(`${game} oynuyoruz, gel! Bağlantıya dokun, adını yaz:\n${link}`)}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <MessageCircle size={18} aria-hidden />
        WhatsApp’tan çağır
      </a>
      <button
        type="button"
        className="tk-btn tk-btn--quiet tk-btn--block"
        onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => {})}
      >
        <Copy size={17} aria-hidden />
        {copied ? 'Bağlantı kopyalandı' : 'Bağlantıyı kopyala'}
      </button>
    </div>
  );
}
