import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Image as ImageIcon, MessageCircle } from 'lucide-react';
import { Sheet } from './kit';
import { drawShareImage } from './shareImage';

/**
 * Sonuç paylaşımı. data: { tool, path, heading, sub, rows: [{ name, value, lead }] }
 * Metin WhatsApp'a, görsel telefonun paylaş menüsüne gider; ikisinde de site adresi bulunur.
 */
export default function ShareSheet({ data, onClose }) {
  const [status, setStatus] = useState('');
  const url = `https://kuraline.xyz${data.path}`;
  const text = [
    `*${data.tool}* · ${data.heading}`,
    data.sub,
    data.rows.map((row, i) => `${row.lead ? '🏆' : `${i + 1}.`} ${row.name}${row.value === undefined ? '' : `: ${row.value}`}`).join('\n'),
    url,
  ]
    .filter(Boolean)
    .join('\n\n');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Kopyalandı');
    } catch {
      setStatus('Kopyalanamadı');
    }
  };

  // Görsel pencere açılınca hazırlanır: Safari, dokunuştan sonra bekletilen paylaşımı reddeder
  const image = useRef(null);
  useEffect(() => {
    image.current = drawShareImage(data);
    image.current.catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- açıldığı andaki skor
  }, []);

  const download = (file) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    setStatus('Görsel indirildi');
  };

  const shareImage = async () => {
    let file;
    try {
      file = new File([await image.current], 'kuraline-skor.png', { type: 'image/png' });
    } catch {
      setStatus('Görsel hazırlanamadı');
      return;
    }
    if (!navigator.canShare?.({ files: [file] })) {
      download(file);
      return;
    }
    try {
      await navigator.share({ files: [file], text: url });
    } catch (err) {
      if (err?.name !== 'AbortError') download(file);
    }
  };

  return (
    <Sheet title="Paylaş" onClose={onClose}>
      <div className="tk-stack">
        <a
          className="tk-btn tk-btn--wa tk-btn--big tk-btn--block"
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={20} aria-hidden />
          WhatsApp’a gönder
        </a>
        <button type="button" className="tk-btn tk-btn--block" onClick={shareImage}>
          <ImageIcon size={18} aria-hidden />
          Görsel olarak paylaş
        </button>
        <button type="button" className="tk-btn tk-btn--quiet tk-btn--block" onClick={copy}>
          {status === 'Kopyalandı' ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
          Metni kopyala
        </button>
        <p className="tk-note tk-note--center" role="status">
          {status}
        </p>
      </div>
    </Sheet>
  );
}
