import { useEffect, useMemo, useState } from 'react';
import { useChat } from '../tools/ui/useChat';
import { useVoice } from '../tools/ui/useVoice';

/** Yoklama birkaç saniye geç gelebilir: durum ancak bu kadar sürerse doğru sayılır. */
export function useLate(flag, ms = 3500) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!flag) return undefined;
    const timer = window.setTimeout(() => setLate(true), ms);
    return () => {
      window.clearTimeout(timer);
      setLate(false);
    };
  }, [flag, ms]);
  return flag && late;
}

/** Masadakiler ve aralarındaki sohbet. Ses ile yazı oyunun değil masanındır. */
export function useTalk({ masa, me, enabled, sendRef }) {
  const [locked, lockChat] = useState(false);
  const list = masa?.people;
  const people = useMemo(() => Object.fromEntries((list ?? []).map((p, i) => [p.id, { name: p.name || `Oyuncu ${i + 1}`, color: i }])), [list]);
  const send = (message) => sendRef.current?.(message);
  const chat = useChat({ me, people, enabled, locked, send });
  const voice = useVoice({ game: 'masa', me, people, enabled, send });
  return { people, chat, voice, lockChat };
}
