import { useEffect, useRef, useState } from 'react';
import { Bot, Send, CheckCircle2, Ban, Rocket, X } from 'lucide-react';
import { apiRequest } from '../lib/api.js';

const SUGGESTED = [
  'Who is the top scorer?',
  'What is the current run rate?',
  'Who took the most wickets?',
  'How many extras so far?',
  'What is the weather tomorrow?',
];

export default function AskMatch({ matchId }) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [history.length, open]);

  async function ask(qText) {
    const clean = qText.trim();
    if (!clean) return;
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/api/ai/ask', {
        method: 'POST',
        body: { matchId, question: clean },
      });
      setHistory((prev) => [...prev, data].slice(-15));
      setQuestion('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {/* Side Chat Window (hidden until rocket button is clicked) */}
      {open && (
        <aside
          id="grounded-ai-drawer"
          role="dialog"
          aria-label="Grounded AI Side Chat"
          className="flex h-[32rem] max-h-[80vh] w-[calc(100vw-2.5rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-purple-500/40 bg-slate-900 shadow-2xl shadow-purple-950/60"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/80 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-500 text-white shadow-sm shadow-purple-900/50">
                <Rocket className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-bold leading-tight text-white">Grounded AI</h2>
                <p className="text-[10px] text-purple-300">Ask the Match • Stored data only</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Grounded AI chat"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Messages area */}
          <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {history.length === 0 ? (
              <div className="space-y-3 py-2">
                <div className="flex items-start gap-2 rounded-xl border border-purple-500/20 bg-purple-950/20 p-3 text-xs text-slate-200">
                  <Bot className="mt-0.5 h-4 w-4 shrink-0 text-purple-400" aria-hidden="true" />
                  <p className="leading-relaxed">
                    Hi! I&apos;m <strong className="text-white">Grounded AI</strong>. Ask me anything
                    about this live match — I answer strictly from stored data and refuse unknown
                    questions.
                  </p>
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-medium text-slate-400">Quick questions:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {SUGGESTED.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => ask(prompt)}
                        disabled={loading}
                        className="rounded-full border border-slate-700 bg-slate-950/80 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:border-purple-400/60 hover:text-purple-200"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              history.map((item, idx) => (
                <div key={`${item.dataAsOfSeq}-${idx}`} className="space-y-1.5 text-xs">
                  {/* User question bubble */}
                  <div className="ml-8 rounded-2xl rounded-br-sm bg-purple-500/25 px-3 py-2 text-right text-white">
                    {item.question}
                  </div>
                  {/* Grounded AI reply bubble */}
                  <div
                    className={`mr-6 rounded-2xl rounded-bl-sm border p-3 ${
                      item.refused
                        ? 'border-amber-500/30 bg-amber-950/25 text-slate-200'
                        : 'border-purple-500/30 bg-slate-950/80 text-slate-200'
                    }`}
                  >
                    <p className="leading-relaxed">{item.answer}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                      {item.refused ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                          <Ban className="h-3 w-3" aria-hidden="true" />
                          Refused
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Grounded (#{item.dataAsOfSeq})
                        </span>
                      )}
                      <span>•</span>
                      <span>{item.source}</span>
                    </div>
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="mr-12 rounded-2xl rounded-bl-sm border border-purple-500/20 bg-slate-950/60 px-3 py-2 text-xs italic text-purple-300">
                Checking stored match data...
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input footer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(question);
            }}
            className="border-t border-slate-800 bg-slate-950/70 p-3"
          >
            {error && (
              <p role="alert" className="mb-2 rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-xs text-rose-300">
                {error}
              </p>
            )}
            <div className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about score, CRR, top scorer..."
                aria-label="Ask Grounded AI a question"
                className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-1 rounded-xl bg-purple-500 px-3 py-2 text-xs font-bold text-white transition hover:bg-purple-400 disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Ask
              </button>
            </div>
          </form>
        </aside>
      )}

      {/* Floating Rocket Button (exact same purple color as Ask button) */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="grounded-ai-drawer"
        aria-label={open ? 'Hide Grounded AI chat' : 'Open Grounded AI chat'}
        className="group inline-flex h-14 w-14 items-center justify-center rounded-full bg-purple-500 text-white shadow-xl shadow-purple-950/70 ring-2 ring-purple-300/30 transition hover:scale-105 hover:bg-purple-400 focus:outline-none focus:ring-purple-300"
      >
        {open ? (
          <X className="h-6 w-6" aria-hidden="true" />
        ) : (
          <Rocket className="h-6 w-6 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
