import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../lib/api.js';

export default function FanChat({ matchId, messages, onRequireAuth }) {
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  async function handleSend(e) {
    e.preventDefault();
    setError('');
    if (!user) {
      onRequireAuth();
      return;
    }
    const trimmed = text.trim();
    if (!trimmed) return;

    setSending(true);
    try {
      await apiRequest('/api/chat', {
        method: 'POST',
        body: { matchId, text: trimmed },
      });
      setText('');
    } catch (err) {
      if (err.status === 422) {
        setError(`Blocked by AI moderation (422): ${err.message}`);
      } else if (err.status === 429) {
        setError(`Rate limit reached (429): ${err.message}`);
      } else {
        setError(err.message);
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      aria-label="Live Fan Chat"
      className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/70"
    >
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white sm:text-base">
          <MessageSquare className="h-4 w-4 text-sky-400" aria-hidden="true" />
          Fan Chat
        </h2>
        <span className="text-[11px] text-slate-400">5 msgs / 10s • AI moderated</span>
      </div>

      <div className="scrollbar-thin h-72 space-y-2.5 overflow-y-auto px-4 py-3">
        {messages.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-400">
            No messages yet. Say hello to fellow fans!
          </p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="rounded-xl bg-slate-950/60 px-3 py-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white">
                  {m.userName}
                  {m.userRole === 'admin' && (
                    <span className="ml-1.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                      ADMIN
                    </span>
                  )}
                </span>
                <span className="text-[10px] text-slate-500">
                  {new Date(m.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="mt-1 text-slate-200">{m.text}</p>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={handleSend} className="border-t border-slate-800 p-3">
        {error && (
          <div
            role="alert"
            className="mb-2 flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-2.5 py-2 text-xs text-rose-200"
          >
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
        <div className="flex gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={280}
            placeholder={user ? 'Share your reaction...' : 'Log in to join the fan chat...'}
            aria-label="Chat message"
            className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none sm:text-sm"
          />
          <button
            type="submit"
            disabled={sending}
            aria-label="Send chat message"
            className="inline-flex items-center justify-center rounded-xl bg-sky-500 px-3.5 py-2 text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </section>
  );
}
