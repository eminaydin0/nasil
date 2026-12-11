import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Bot, X, Send, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { sendChatMessage } from '../../lib/ai/chatClient';

const STORAGE_KEY = 'kuraline_kurali_messages_v3';

const ASSISTANT_NAME = 'KurAli';

const QUICK_PROMPTS = [
  'Okey nasıl oynanır?',
  '4 kişilik ev oyunu öner',
  'Pişti ile batak farkı ne?',
  '101 okey ceza puanları',
];

const WELCOME = {
  role: 'assistant',
  content:
    `Selam! Ben **${ASSISTANT_NAME}** — Kuralı Ne? sitesinin AI asistanıyım.\n\nKural, strateji, "ne oynayalım?" veya site araçları — ne sorarsan adım adım anlatırım. Aşağıdaki hızlı sorulardan birine de basabilirsin.`,
};

const TOOL_PAGES = {
  '/araclar/okey-sayaci': 'Okey sayacı',
  '/araclar/101-yazboz': '101 okey yazboz',
  '/araclar/batak-yazboz': 'Batak yazboz',
  '/araclar/takim-olusturucu': 'Takım oluşturucu',
  '/araclar/halisaha-takim-olusturucu': 'Halı saha takım oluşturucu',
  '/araclar/karar-carki': 'Karar çarkı',
  '/araclar/kura-cek': 'Kura çekme',
  '/araclar/tombala': 'Tombala',
  '/araclar/isim-sehir-hayvan': 'İsim şehir hayvan',
  '/araclar/sessiz-sinema': 'Sessiz sinema kelime üretici',
  '/araclar/zar-at': 'Zar at',
  '/araclar/skor-tablosu': 'Skor tablosu',
};

function normalizeMessage(raw) {
  if (!raw || typeof raw.content !== 'string') return null;
  const content = raw.content.trim();
  if (!content) return null;
  return {
    role: raw.role === 'user' ? 'user' : 'assistant',
    content,
  };
}

function normalizeMessages(list) {
  if (!Array.isArray(list)) return [WELCOME];
  const normalized = list.map(normalizeMessage).filter(Boolean);
  return normalized.length ? normalized : [WELCOME];
}

function loadStoredMessages() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [WELCOME];
    return normalizeMessages(JSON.parse(raw));
  } catch {
    return [WELCOME];
  }
}

function renderMessageText(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-bold text-warm-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part.split('\n').map((line, j, arr) => (
      <span key={`${i}-${j}`}>
        {line}
        {j < arr.length - 1 ? <br /> : null}
      </span>
    ));
  });
}

function buildPageContext(pathname) {
  const ctx = { pathname };

  const gameMatch = pathname.match(/^\/oyun\/([^/]+)/);
  if (gameMatch) {
    ctx.gameSlug = decodeURIComponent(gameMatch[1]);
    const h1 = document.querySelector('main h1');
    if (h1?.textContent?.trim()) {
      ctx.gameName = h1.textContent.trim();
    }
  }

  const catMatch = pathname.match(/^\/kategori\/([^/]+)/);
  if (catMatch) ctx.category = decodeURIComponent(catMatch[1]);

  const toolName = TOOL_PAGES[pathname];
  if (toolName) ctx.toolName = toolName;

  return ctx;
}

function lockBodyScroll() {
  const scrollY = window.scrollY;
  const { style } = document.body;
  const prev = {
    overflow: style.overflow,
    position: style.position,
    top: style.top,
    width: style.width,
    paddingRight: style.paddingRight,
  };

  const scrollbarGap = window.innerWidth - document.documentElement.clientWidth;
  style.overflow = 'hidden';
  style.position = 'fixed';
  style.top = `-${scrollY}px`;
  style.width = '100%';
  if (scrollbarGap > 0) {
    style.paddingRight = `${scrollbarGap}px`;
  }

  return () => {
    style.overflow = prev.overflow;
    style.position = prev.position;
    style.top = prev.top;
    style.width = prev.width;
    style.paddingRight = prev.paddingRight;
    window.scrollTo(0, scrollY);
  };
}

function isMobileViewport() {
  return typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches;
}

function GameAssistant() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(loadStoredMessages);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const messagesRef = useRef(messages);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
  }, [messages]);

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) {
      delete document.body.dataset.assistantOpen;
      return undefined;
    }

    document.body.dataset.assistantOpen = 'true';

    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);

    const unlockScroll = isMobileViewport() ? lockBodyScroll() : undefined;

    return () => {
      window.removeEventListener('keydown', onKey);
      delete document.body.dataset.assistantOpen;
      unlockScroll?.();
    };
  }, [open]);

  const sendMessage = useCallback(
    async (text) => {
      const trimmed = String(text ?? '').trim();
      if (!trimmed || loading) return;

      const userMsg = { role: 'user', content: trimmed };
      const nextMessages = [...messagesRef.current, userMsg];
      const apiMessages = nextMessages.filter(
        (m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'
      );

      messagesRef.current = nextMessages;
      setMessages(nextMessages);
      setInput('');
      setLoading(true);

      try {
        const { reply } = await sendChatMessage(apiMessages, buildPageContext(location.pathname));
        const withReply = [...nextMessages, { role: 'assistant', content: reply }];
        messagesRef.current = withReply;
        setMessages(withReply);
      } catch (err) {
        const withError = [
          ...nextMessages,
          {
            role: 'assistant',
            content: err.message || 'Şu an yanıt veremiyorum. Biraz sonra tekrar dene.',
          },
        ];
        messagesRef.current = withError;
        setMessages(withError);
      } finally {
        setLoading(false);
      }
    },
    [loading, location.pathname]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const text = inputRef.current?.value ?? input;
    sendMessage(text);
  };

  useEffect(() => {
    const onOpen = (event) => {
      setOpen(true);
      const prompt = event.detail?.prompt;
      if (prompt) sendMessage(prompt);
    };
    window.addEventListener('kurali:open', onOpen);
    return () => window.removeEventListener('kurali:open', onOpen);
  }, [sendMessage]);

  const clearChat = () => {
    messagesRef.current = [WELCOME];
    setMessages([WELCOME]);
    sessionStorage.removeItem(STORAGE_KEY);
  };

  return (
    <div className={`game-assistant${open ? ' game-assistant--open' : ''}`} aria-live="polite">
      {open && (
        <div
          className="game-assistant-panel"
          role="dialog"
          aria-modal="true"
          aria-label={`${ASSISTANT_NAME} sohbet`}
        >
          <header className="game-assistant-header">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="game-assistant-avatar">
                <Bot size={16} aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="game-assistant-name">{ASSISTANT_NAME}</p>
                <p className="game-assistant-role">Kuralı Ne? · AI asistan</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={clearChat}
                className="game-assistant-icon-btn"
                aria-label="Sohbeti temizle"
                title="Temizle"
              >
                <Trash2 size={16} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="game-assistant-icon-btn"
                aria-label="Asistanı kapat"
              >
                <X size={18} />
              </button>
            </div>
          </header>

          <div ref={listRef} className="game-assistant-messages">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`game-assistant-bubble ${
                  msg.role === 'user' ? 'game-assistant-bubble--user' : 'game-assistant-bubble--bot'
                }`}
              >
                {renderMessageText(msg.content)}
              </div>
            ))}
            {loading && (
              <div className="game-assistant-bubble game-assistant-bubble--bot game-assistant-typing">
                <Loader2 size={16} className="animate-spin" aria-hidden />
                <span>Düşünüyorum…</span>
              </div>
            )}
          </div>

          {messages.length <= 2 && (
            <div className="game-assistant-chips">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="game-assistant-chip"
                  onClick={() => sendMessage(prompt)}
                  disabled={loading}
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit} className="game-assistant-form">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onFocus={() => {
                window.setTimeout(() => {
                  inputRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                }, 320);
              }}
              placeholder="Oyun kuralı sor…"
              className="game-assistant-input"
              maxLength={900}
              disabled={loading}
              aria-label="Mesajınız"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="game-assistant-send"
              aria-label="Gönder"
            >
              <Send size={18} aria-hidden />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`game-assistant-fab ${open ? 'game-assistant-fab--open' : ''}`}
        aria-expanded={open}
        aria-label={open ? `${ASSISTANT_NAME}'yi kapat` : `${ASSISTANT_NAME}'yi aç`}
      >
        {open ? <X size={22} aria-hidden /> : <Sparkles size={22} aria-hidden />}
        {!open && <span className="game-assistant-fab-label">{ASSISTANT_NAME}</span>}
      </button>
    </div>
  );
}

export default GameAssistant;
