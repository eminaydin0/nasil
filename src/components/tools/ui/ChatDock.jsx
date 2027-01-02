import { useEffect, useRef, useState } from 'react';
import { Lock, MessageCircle, SendHorizontal, SmilePlus } from 'lucide-react';
import { Sheet } from './kit';
import { useMasa } from './masa';
import { VoiceButton, VoiceSheet, VoiceTalkers } from './VoiceDock';
import { MAX_TEXT, QUICK_LINES, REACTIONS } from './useChat';

/**
 * Oda sohbeti: sağ altta tepki ve sohbet düğmeleri, gelen mesaj için kısa balon,
 * ekranda yükselen emojiler. `chat` useChat'in döndürdüğü nesnedir.
 * plain: emoji tepkileri olmadan, yalnız yazılı sohbet.
 * voice: useVoice'un döndürdüğü nesne; verilirse mikrofon düğmesi de çıkar.
 */
export default function ChatDock({ chat, voice = null, plain = false, lockedNote = 'Cevaplar yazılırken sohbet kapalı. Tepki atabilirsin.' }) {
  const [tray, setTray] = useState(false);
  const { open, setOpen, unread, toast, floaters, enabled } = chat;

  // Tepki tepsisi bir süre dokunulmazsa kendiliğinden kapanır
  const [touched, setTouched] = useState(0);
  useEffect(() => {
    if (!tray) return undefined;
    const timer = window.setTimeout(() => setTray(false), 4500);
    return () => window.clearTimeout(timer);
  }, [tray, touched]);

  const masa = useMasa();
  const line = voice ?? masa?.voice; // kendi sesi olmayan oyunda da masanın sesi sürer
  const talk = line?.enabled ? line : null;
  if (!enabled && !talk) return null;

  const react = (emoji) => {
    chat.sendReaction(emoji);
    setTouched((n) => n + 1);
  };

  return (
    <>
      <div className="tk-dock-space" aria-hidden />
      <div className="tk-floaters" aria-hidden>
        {(plain ? [] : floaters).map((f) => (
          <span key={f.key} className="tk-floater" style={{ left: `${f.x}%`, '--c': `var(--tk-c${f.color % 6})` }}>
            <b>{f.emoji}</b>
            <small>{f.name}</small>
          </span>
        ))}
      </div>

      <div className="tk-dock">
        {talk && !plain ? <VoiceTalkers voice={talk} /> : null}
        {toast && !open ? (
          <button type="button" className="tk-dock-toast" style={{ '--c': `var(--tk-c${toast.color % 6})` }} onClick={() => setOpen(true)}>
            <strong>{toast.name}</strong>
            <span>{toast.text}</span>
          </button>
        ) : null}
        {tray ? (
          <div className="tk-dock-tray" role="group" aria-label="Tepki gönder">
            {REACTIONS.map((emoji) => (
              <button key={emoji} type="button" onClick={() => react(emoji)} aria-label={`${emoji} gönder`}>
                {emoji}
              </button>
            ))}
          </div>
        ) : null}
        <div className="tk-dock-btns">
          {talk ? <VoiceButton voice={talk} /> : null}
          {plain || !enabled ? null : (
            <button type="button" className={`tk-dock-btn${tray ? ' is-on' : ''}`} aria-expanded={tray} aria-label="Tepki at" onClick={() => setTray((v) => !v)}>
              <SmilePlus size={22} aria-hidden />
            </button>
          )}
          {enabled ? (
            <button type="button" className="tk-dock-btn" aria-label={unread ? `Sohbet, ${unread} yeni mesaj` : 'Sohbet'} onClick={() => setOpen(true)}>
              <MessageCircle size={22} aria-hidden />
              {unread ? <i className="tk-dock-badge">{unread > 9 ? '9+' : unread}</i> : null}
            </button>
          ) : null}
        </div>
      </div>

      {talk?.open ? <VoiceSheet voice={talk} /> : null}
      {open && enabled ? <ChatSheet chat={chat} plain={plain} lockedNote={lockedNote} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function ChatSheet({ chat, plain, lockedNote, onClose }) {
  const { messages, locked } = chat;
  const [draft, setDraft] = useState('');
  const [slow, setSlow] = useState(false);
  const end = useRef(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const submit = (text) => {
    const sent = chat.sendText(text);
    setSlow(!sent && Boolean(text.trim()));
    if (sent && text === draft) setDraft('');
  };

  return (
    <Sheet
      title="Masa sohbeti"
      onClose={onClose}
      footer={
        <div className="tk-stack" style={{ width: '100%', gap: '0.55rem' }}>
          {plain ? null : (
            <div className="tk-chat-reacts" role="group" aria-label="Tepki gönder">
              {REACTIONS.map((emoji) => (
                <button key={emoji} type="button" onClick={() => chat.sendReaction(emoji)} aria-label={`${emoji} gönder`}>
                  {emoji}
                </button>
              ))}
            </div>
          )}
          {locked ? (
            <p className="tk-chat-locked">
              <Lock size={15} aria-hidden />
              {lockedNote}
            </p>
          ) : (
            <>
              <div className="tk-chat-quick">
                {(plain ? QUICK_LINES.map((line) => line.replace(/\p{Extended_Pictographic}/gu, '').trim()) : QUICK_LINES).map((line) => (
                  <button key={line} type="button" className="tk-chip" onClick={() => submit(line)}>
                    {line}
                  </button>
                ))}
              </div>
              <form
                className="tk-name"
                onSubmit={(event) => {
                  event.preventDefault();
                  submit(draft);
                }}
              >
                <input
                  className="tk-input"
                  value={draft}
                  maxLength={MAX_TEXT}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Bir şey yaz…"
                  aria-label="Mesaj"
                  autoComplete="off"
                  enterKeyHint="send"
                />
                <button type="submit" className="tk-iconbtn tk-iconbtn--main" aria-label="Gönder" disabled={!draft.trim()}>
                  <SendHorizontal size={20} aria-hidden />
                </button>
              </form>
              {slow ? <p className="tk-note tk-note--center">{plain ? 'Biraz yavaş, kanka' : 'Biraz yavaş, kanka 🙂'}</p> : null}
            </>
          )}
        </div>
      }
    >
      {messages.length ? (
        <ol className="tk-chat" aria-live="polite">
          {messages.map((m, i) => {
            const head = !m.mine && messages[i - 1]?.id !== m.id;
            return (
              <li key={m.mid} className={`tk-msg${m.mine ? ' is-mine' : ''}`} style={{ '--c': `var(--tk-c${m.color % 6})` }}>
                {head ? <span className="tk-msg-name">{m.name}</span> : null}
                <p>{m.text}</p>
              </li>
            );
          })}
          <li ref={end} aria-hidden className="tk-chat-end" />
        </ol>
      ) : (
        <p className="tk-chat-empty">
          {locked ? 'Tur bitince sohbet açılır.' : 'Masada sessizlik var. İlk lafı sen at.'}
          <small>Mesajlar hiçbir yerde saklanmaz, sayfa kapanınca gider.</small>
        </p>
      )}
    </Sheet>
  );
}
