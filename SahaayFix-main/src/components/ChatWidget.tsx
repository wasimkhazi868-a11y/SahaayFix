import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MessageCircle, Send, X } from 'lucide-react';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const MAX_CHARS = 500;
const MAX_HISTORY = 6;

const WELCOME_MESSAGE: ChatMessage = {
  role: 'assistant',
  content: 'Hi! I am the SahaayFix assistant. Ask me anything about bookings, cancellations, or services.',
};

const CHAT_WIDGET_CSS = `
.sf-chat-fab{
  position:fixed;
  right:20px;
  bottom:20px;
  z-index:44;
  display:inline-flex;
  align-items:center;
  gap:8px;
  height:52px;
  padding:0 18px;
  border-radius:999px;
  border:0;
  background:#13213a;
  color:#fff;
  font:600 14px/1 "Segoe UI",system-ui,-apple-system,sans-serif;
  box-shadow:0 10px 28px rgba(19,33,58,.24);
  cursor:pointer;
  transition:transform .16s ease,background .16s ease,box-shadow .16s ease;
}
.sf-chat-fab:hover{background:#2563eb;transform:translateY(-1px);box-shadow:0 14px 32px rgba(37,99,235,.28)}
.sf-chat-fab:focus-visible{outline:3px solid #93c5fd;outline-offset:2px}
.sf-chat-panel{
  position:fixed;
  right:20px;
  bottom:84px;
  z-index:55;
  width:min(380px,calc(100vw - 24px));
  height:min(520px,calc(100vh - 116px));
  display:flex;
  flex-direction:column;
  background:#fff;
  border:1px solid #e2e8f0;
  border-radius:18px;
  box-shadow:0 20px 50px rgba(15,23,42,.18);
  overflow:hidden;
  font:14px/1.45 "Segoe UI",system-ui,-apple-system,sans-serif;
  color:#13213a;
}
.sf-chat-head{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
  padding:14px 16px;
  background:#13213a;
  color:#fff;
}
.sf-chat-head strong{display:block;font-size:15px;font-weight:700;line-height:1.2}
.sf-chat-head small{display:block;font-size:12px;color:#cbd5e1;margin-top:2px}
.sf-chat-close{
  width:44px;
  height:44px;
  border-radius:10px;
  border:0;
  background:rgba(255,255,255,.12);
  color:#fff;
  display:inline-flex;
  align-items:center;
  justify-content:center;
  cursor:pointer;
  flex:none;
}
.sf-chat-close:hover{background:rgba(255,255,255,.22)}
.sf-chat-body{
  flex:1;
  overflow-y:auto;
  padding:14px;
  display:flex;
  flex-direction:column;
  gap:10px;
  background:#f8fafc;
}
.sf-chat-msg{
  max-width:85%;
  padding:10px 12px;
  border-radius:14px;
  font-size:13.5px;
  line-height:1.45;
  white-space:pre-wrap;
  word-break:break-word;
}
.sf-chat-msg.is-assistant{
  align-self:flex-start;
  background:#fff;
  color:#13213a;
  border:1px solid #e2e8f0;
  border-bottom-left-radius:4px;
}
.sf-chat-msg.is-user{
  align-self:flex-end;
  background:#2563eb;
  color:#fff;
  border-bottom-right-radius:4px;
}
.sf-chat-loading{
  align-self:flex-start;
  display:inline-flex;
  align-items:center;
  gap:8px;
  padding:9px 12px;
  border-radius:14px;
  background:#fff;
  border:1px solid #e2e8f0;
  color:#475569;
  font-size:13px;
}
.sf-chat-error{
  margin:0 14px 8px;
  padding:8px 10px;
  border-radius:10px;
  background:#fef2f2;
  border:1px solid #fecaca;
  color:#991b1b;
  font-size:12.5px;
}
.sf-chat-form{
  border-top:1px solid #e2e8f0;
  padding:10px 12px 12px;
  background:#fff;
}
.sf-chat-input-row{
  display:flex;
  gap:8px;
  align-items:flex-end;
}
.sf-chat-input{
  flex:1;
  min-width:0;
  resize:none;
  min-height:44px;
  max-height:96px;
  padding:10px 12px;
  border:1px solid #cbd5e1;
  border-radius:12px;
  font:inherit;
  font-size:15px;
  color:#13213a;
  background:#fff;
}
.sf-chat-input:focus{outline:none;border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.12)}
.sf-chat-send{
  width:44px;
  height:44px;
  flex:none;
  border-radius:12px;
  border:0;
  background:#2563eb;
  color:#fff;
  display:inline-flex;
  align-items:center;
  justify-content:center;
  cursor:pointer;
}
.sf-chat-send:hover:not(:disabled){background:#1d4ed8}
.sf-chat-send:disabled{opacity:.5;cursor:not-allowed}
.sf-chat-meta{
  display:flex;
  justify-content:space-between;
  align-items:center;
  margin-top:5px;
  font-size:11px;
  color:#64748b;
}
.sf-spin{animation:sf-chat-spin 1s linear infinite}
@keyframes sf-chat-spin{to{transform:rotate(360deg)}}
@media(max-width:760px){
  .sf-chat-fab{
    right:12px;
    bottom:calc(86px + env(safe-area-inset-bottom));
    height:44px;
    padding:0 14px;
    font-size:13px;
  }
  .sf-chat-panel{
    right:12px;
    left:12px;
    width:auto;
    bottom:calc(86px + env(safe-area-inset-bottom));
    height:min(460px,calc(100dvh - 106px - env(safe-area-inset-bottom)));
  }
  .sf-chat-input{font-size:16px}
}
body:has(.modal-backdrop.show, .provider-profile.show, .location-sheet-backdrop.show) .sf-chat-fab{
  display:none;
}
`;

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bodyRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (open && bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [open, messages, loading]);

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    if (trimmed.length > MAX_CHARS) {
      setError(`Questions must be ${MAX_CHARS} characters or fewer.`);
      return;
    }

    const userMsg: ChatMessage = { role: 'user', content: trimmed };
    const nextHistory = [...messages, userMsg];
    const payloadMessages = nextHistory.slice(-MAX_HISTORY);

    setMessages(nextHistory);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: payloadMessages }),
      });

      let data: { reply?: unknown; error?: unknown } = {};
      try {
        data = (await res.json()) as { reply?: unknown; error?: unknown };
      } catch {
        data = {};
      }

      if (!res.ok) {
        const msg =
          typeof data.error === 'string' && data.error.trim()
            ? data.error
            : 'Could not get a reply right now. Please try again.';
        setError(msg);
        return;
      }

      if (typeof data.reply !== 'string' || !data.reply.trim()) {
        setError('Received an empty reply. Please try again.');
        return;
      }

      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply as string }]);
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  return (
    <>
      <style>{CHAT_WIDGET_CSS}</style>

      {open && (
        <div
          className="sf-chat-panel"
          role="dialog"
          aria-modal="false"
          aria-label="SahaayFix Help Chat"
        >
          <div className="sf-chat-head">
            <div>
              <strong>SahaayFix Assistant</strong>
              <small>Ask about bookings, cancellations &amp; services</small>
            </div>
            <button
              type="button"
              className="sf-chat-close"
              aria-label="Close chat"
              onClick={() => setOpen(false)}
            >
              <X size={18} />
            </button>
          </div>

          <div className="sf-chat-body" ref={bodyRef}>
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`sf-chat-msg ${msg.role === 'user' ? 'is-user' : 'is-assistant'}`}
              >
                {msg.content}
              </div>
            ))}
            {loading && (
              <div className="sf-chat-loading" role="status">
                <Loader2 size={15} className="sf-spin" />
                <span>Thinking…</span>
              </div>
            )}
          </div>

          {error && (
            <div className="sf-chat-error" role="alert">
              {error}
            </div>
          )}

          <form className="sf-chat-form" onSubmit={handleSubmit}>
            <div className="sf-chat-input-row">
              <textarea
                ref={inputRef}
                className="sf-chat-input"
                rows={1}
                maxLength={MAX_CHARS}
                placeholder="Type your question..."
                value={input}
                disabled={loading}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={handleKeyDown}
              />
              <button
                type="submit"
                className="sf-chat-send"
                aria-label="Send message"
                disabled={loading || !input.trim()}
              >
                {loading ? <Loader2 size={16} className="sf-spin" /> : <Send size={16} />}
              </button>
            </div>
            <div className="sf-chat-meta">
              <span>Press Enter to send</span>
              <span>
                {input.length}/{MAX_CHARS}
              </span>
            </div>
          </form>
        </div>
      )}

      <button
        type="button"
        className="sf-chat-fab"
        aria-label={open ? 'Close help chat' : 'Open help chat'}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? <X size={20} /> : <MessageCircle size={20} />}
        <span>{open ? 'Close' : 'Help Chat'}</span>
      </button>
    </>
  );
}
