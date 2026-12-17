import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { readStored, writeStored } from './storage';

/**
 * Telefondan telefona oyun odası. Supabase Realtime yayını kullanır: tablo yok, hiçbir şey saklanmaz.
 * Odayı kuran telefon oyunun tek sahibidir; diğerleri `send` ile istek yollar, o da durumu yayınlar.
 */

// Karışan harf ve rakamlar (0/O, 1/I, Q/W/X) yok
const ALPHABET = 'ABCDEFGHJKLMNPRSTUVYZ23456789';

export function newRoomCode() {
  const bytes = crypto.getRandomValues(new Uint32Array(5));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

export function cleanRoomCode(value) {
  const code = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return code.length === 5 ? code : null;
}

/** Bu telefonun oyun kimliği: sayfa yenilense de aynı oyuncu olarak döner. */
export function deviceId() {
  const saved = readStored('kuraline_cihaz_v1', null);
  if (typeof saved === 'string' && saved.length > 8) return saved;
  const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
  writeStored('kuraline_cihaz_v1', id);
  return id;
}

/**
 * @param kind  oyun adı (tombala, ish)
 * @param code  oda kodu; null ise bağlanmaz
 * @param id    bu bağlantının kimliği
 * @param onMessage ({ type, ...veri })
 */
export function useRoom({ kind, code, id, onMessage }) {
  const [status, setStatus] = useState('idle');
  const [online, setOnline] = useState([]);
  const channelRef = useRef(null);
  const handler = useRef(onMessage);

  useEffect(() => {
    handler.current = onMessage;
  });

  useEffect(() => {
    if (!code) return undefined;
    const channel = supabase.channel(`oyun-${kind}-${code}`, {
      config: { broadcast: { self: false }, presence: { key: id } },
    });
    channelRef.current = channel;
    channel
      .on('broadcast', { event: 'm' }, ({ payload }) => payload && handler.current(payload))
      .on('presence', { event: 'sync' }, () => setOnline(Object.keys(channel.presenceState())))
      .subscribe((next) => {
        setStatus(next === 'SUBSCRIBED' ? 'open' : 'connecting');
        if (next === 'SUBSCRIBED') channel.track({ at: Date.now() });
      });
    return () => {
      channelRef.current = null;
      setStatus('idle');
      setOnline([]);
      supabase.removeChannel(channel);
    };
  }, [kind, code, id]);

  const send = useCallback((message) => {
    channelRef.current?.send({ type: 'broadcast', event: 'm', payload: message });
  }, []);

  return { status: code ? (status === 'idle' ? 'connecting' : status) : 'idle', online, send };
}
