import { useCallback, useEffect, useRef, useState } from 'react';
import { useMasa } from './masa';

/**
 * Oda içi yazılı sohbet ve emoji tepkileri. Odanın mevcut yayın kanalından gider:
 * hiçbir yerde saklanmaz, sonradan gelen eski mesajları görmez.
 *
 * Mesajlar:  { type: 'chat', id, mid, text }   { type: 'react', id, mid, emoji }
 */

export const REACTIONS = ['😂', '👏', '🔥', '😮', '😡', '🤔'];
export const QUICK_LINES = ['Hadi ama 😄', 'İtiraz ediyorum!', 'Helal olsun 👏', 'Bir el daha?'];
export const MAX_TEXT = 140;

const KEEP = 60; // ekranda tutulan son mesaj
const MAX_FLOATERS = 14;
const SEND_GAP = { chat: 1200, react: 350 }; // kendi gönderme aralığın
const BURST = { count: 8, ms: 5000 }; // birinden gelen: 5 saniyede en çok 8 olay

export function cleanText(value) {
  return String(value || '')
    // eslint-disable-next-line no-control-regex -- kontrol karakterleri atılır
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_TEXT);
}

const newMid = () => Math.random().toString(36).slice(2, 10);

/**
 * @param me       bu telefonun oyuncu kimliği
 * @param people   { [id]: { name, color } }: yalnız masada oturanların mesajı gösterilir
 * @param enabled  sohbet açık mı (masayı kuran kapatabilir)
 * @param locked   yazı kilitli mi (ör. cevap yazılırken); tepkiler yine gider
 * @param send     odanın send fonksiyonu
 */
export function useChat(options) {
  const masa = useMasa();
  const own = useChatRoom({ ...options, enabled: options.enabled && !masa });
  const lock = masa?.lockChat;
  const { locked } = options;
  useEffect(() => {
    if (!lock || !locked) return undefined;
    lock(true);
    return () => lock(false);
  }, [lock, locked]);
  return masa ? masa.chat : own;
}

function useChatRoom({ me, people, enabled, locked, send }) {
  const [messages, setMessages] = useState([]);
  const [floaters, setFloaters] = useState([]);
  const [open, setOpenState] = useState(false);
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState(null);
  const lastSent = useRef({ chat: 0, react: 0 });
  const bursts = useRef({});
  const seen = useRef(new Set());
  const toastTimer = useRef(0);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const setOpen = useCallback((next) => {
    setOpenState(next);
    if (next) {
      setUnread(0);
      setToast(null);
    }
  }, []);

  const float = (emoji, person, mine) => {
    const key = newMid();
    const x = 8 + Math.round(Math.random() * 64);
    setFloaters((list) => [...list.slice(-(MAX_FLOATERS - 1)), { key, emoji, name: mine ? 'Sen' : person.name, color: person.color, x }]);
    window.setTimeout(() => setFloaters((list) => list.filter((f) => f.key !== key)), 2800);
  };

  const add = (entry) => setMessages((list) => [...list.slice(-(KEEP - 1)), entry]);

  const allowed = (id) => {
    const now = Date.now();
    const recent = (bursts.current[id] || []).filter((t) => now - t < BURST.ms);
    if (recent.length >= BURST.count) return false;
    bursts.current[id] = [...recent, now];
    return true;
  };

  /** Odadan gelen mesaj sohbetse işler ve true döner. */
  const handle = (msg) => {
    if (msg?.type !== 'chat' && msg?.type !== 'react') return false;
    if (!enabled || typeof msg.id !== 'string' || msg.id === me) return true;
    const person = people[msg.id];
    if (!person) return true;
    const mid = typeof msg.mid === 'string' ? msg.mid.slice(0, 16) : '';
    if (mid && seen.current.has(mid)) return true;
    if (mid) seen.current.add(mid);
    if (!allowed(msg.id)) return true;

    if (msg.type === 'react') {
      if (REACTIONS.includes(msg.emoji)) float(msg.emoji, person, false);
      return true;
    }
    if (locked) return true;
    const text = cleanText(msg.text);
    if (!text) return true;
    const entry = { mid: mid || newMid(), id: msg.id, name: person.name, color: person.color, text, at: Date.now() };
    add(entry);
    if (!open) {
      setUnread((n) => Math.min(99, n + 1));
      setToast(entry);
      window.clearTimeout(toastTimer.current);
      toastTimer.current = window.setTimeout(() => setToast(null), 4000);
    }
    return true;
  };

  const ready = (kind) => {
    const now = Date.now();
    if (now - lastSent.current[kind] < SEND_GAP[kind]) return false;
    lastSent.current[kind] = now;
    return true;
  };

  /** Mesajı gönderir; gönderemediyse false (çok hızlı, boş, kilitli). */
  const sendText = (value) => {
    const text = cleanText(value);
    const self = people[me];
    if (!enabled || locked || !text || !self || !ready('chat')) return false;
    const mid = newMid();
    send({ type: 'chat', id: me, mid, text });
    add({ mid, id: me, name: self.name, color: self.color, text, at: Date.now(), mine: true });
    return true;
  };

  const sendReaction = (emoji) => {
    const self = people[me];
    if (!enabled || !self || !REACTIONS.includes(emoji) || !ready('react')) return false;
    send({ type: 'react', id: me, mid: newMid(), emoji });
    float(emoji, self, true);
    return true;
  };

  return { messages, floaters, open, setOpen, unread, toast, enabled, locked, handle, sendText, sendReaction };
}
