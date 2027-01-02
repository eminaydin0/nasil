import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_VOICES, createVoice } from '../../../lib/voice';
import { useMasa } from './masa';
import { trackEvent } from '../../../utils/analytics';

const IDLE = { joined: false, muted: false, speaking: [], members: [] };

/** Mikrofon açılamayınca kullanıcının ne yapacağını söyler. */
function micError(error) {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return 'Mikrofona izin verilmedi. Tarayıcının site ayarlarından mikrofonu açıp yeniden dene.';
  if (error?.name === 'NotFoundError') return 'Bu cihazda mikrofon bulunamadı.';
  if (error?.name === 'NotReadableError') return 'Mikrofonu başka bir uygulama kullanıyor. Onu kapatıp yeniden dene.';
  return 'Mikrofon açılamadı. Yeniden dene.';
}

/**
 * Masada sesli konuşma (src/lib/voice.js). useChat gibi odanın kanalını paylaşır: gelen mesaj handle'a verilir.
 * @param game     istatistikte görünen oyun adı
 * @param me       bu telefonun oyuncu kimliği
 * @param people   { [id]: { name, color } }: yalnız masada oturanlar konuşur
 * @param enabled  kapanınca konuşmadan da çıkılır
 * @param send     odanın send fonksiyonu
 */
export function useVoice(options) {
  const masa = useMasa();
  const own = useVoiceRoom({ ...options, enabled: options.enabled && !masa });
  // Ortak masada ses masaya aittir: oyun değişince kopmaz
  return masa ? masa.voice : own;
}

function useVoiceRoom({ game, me, people, enabled, send }) {
  const [state, setState] = useState(IDLE);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const engine = useRef(null);
  const meter = useRef(null); // kendi mikrofonunun ses düzeyi
  const sendRef = useRef(send);
  useEffect(() => {
    sendRef.current = send;
  });

  useEffect(() => {
    if (!enabled) return undefined;
    const voice = createVoice({
      me,
      send: (message) => sendRef.current(message),
      onChange: () => setState(voice.snapshot()),
      onEvent: (event) => trackEvent(event === 'connected' ? 'ses_baglandi' : 'ses_baglanamadi', game),
    });
    engine.current = voice;
    const bye = () => voice.leave();
    window.addEventListener('pagehide', bye);
    return () => {
      window.removeEventListener('pagehide', bye);
      voice.destroy();
      engine.current = null;
      setState(IDLE);
      setOpen(false);
      setError('');
    };
  }, [enabled, me, game]);

  const ids = Object.keys(people).join();
  useEffect(() => {
    engine.current?.setPeople(ids.split(','));
  }, [ids, enabled, me, game]);

  const { joined } = state;
  useEffect(() => {
    if (!joined) return undefined;
    const samples = new Uint8Array(512);
    const timer = window.setInterval(() => {
      let level = 0;
      if (meter.current) {
        meter.current.node.getByteTimeDomainData(samples);
        level = Math.sqrt(samples.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / samples.length);
      }
      engine.current?.listen(level);
    }, 150);
    const wake = () => engine.current?.resume();
    document.addEventListener('pointerdown', wake);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('pointerdown', wake);
      meter.current?.context.close();
      meter.current = null;
    };
  }, [joined]);

  const join = async () => {
    const voice = engine.current;
    if (busy || joined || !voice) return;
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      setError('Bu tarayıcı sesli konuşmayı desteklemiyor. Bağlantıyı Chrome ya da Safari ile aç.');
      return;
    }
    setBusy(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (engine.current !== voice) {
        stream.getTracks().forEach((track) => track.stop()); // izin beklerken masadan kalkıldı
        return;
      }
      try {
        const context = new AudioContext();
        const node = context.createAnalyser();
        node.fftSize = 512;
        context.createMediaStreamSource(stream).connect(node);
        context.resume();
        meter.current = { context, node };
      } catch {
        meter.current = null; // yalnız kendi konuşma ışığı yanmaz
      }
      voice.join(stream, () => setError('Mikrofon kapandı. Yeniden katılabilirsin.'));
      trackEvent('ses_katil', game);
    } catch (reason) {
      setError(micError(reason));
    } finally {
      setBusy(false);
    }
  };

  const handle = useCallback((msg) => (engine.current ? engine.current.handle(msg) : msg?.type === 'voice'), []);
  const toggleMute = () => engine.current?.setMuted(!state.muted);
  const leave = () => engine.current?.leave();

  const members = state.members
    .filter((m) => people[m.id])
    .map((m) => ({ ...m, ...people[m.id], mine: m.id === me, speaking: state.speaking.includes(m.id) }));

  return { enabled, joined, muted: state.muted, members, full: !joined && members.length >= MAX_VOICES, busy, error, open, setOpen, join, leave, toggleMute, handle };
}
