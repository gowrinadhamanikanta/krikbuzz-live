import { useState } from 'react';
import { ShieldCheck, Play, Pause, RotateCcw, PlusCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../lib/api.js';

export default function AdminPanel({ match, onMatchChanged }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  if (!user || user.role !== 'admin' || !match) return null;

  async function act(label, fn) {
    setBusy(true);
    setMsg('');
    try {
      await fn();
      setMsg(label);
      onMatchChanged?.();
    } catch (err) {
      setMsg(`Error: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="Admin Match Controls"
      className="rounded-2xl border border-amber-500/30 bg-amber-950/20 p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-amber-200">
          <ShieldCheck className="h-4 w-4 text-amber-400" aria-hidden="true" />
          Admin Controls (Role-Enforced)
        </h2>
        <span className="text-[11px] text-amber-300/80">Server verifies admin JWT</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {match.status === 'paused' ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => act('Simulator resumed.', () => apiRequest(`/api/matches/${match.id}/resume`, { method: 'POST' }))}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" /> Resume
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => act('Simulator paused.', () => apiRequest(`/api/matches/${match.id}/pause`, { method: 'POST' }))}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
          >
            <Pause className="h-3.5 w-3.5" aria-hidden="true" /> Pause
          </button>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() =>
            act('Manual FOUR recorded!', () =>
              apiRequest(`/api/matches/${match.id}/deliveries`, {
                method: 'POST',
                body: { runsBat: 4, extraType: 'none', isWicket: false },
              })
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/20 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/30 disabled:opacity-60"
        >
          <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" /> Bowl 4
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() =>
            act('Manual SIX recorded!', () =>
              apiRequest(`/api/matches/${match.id}/deliveries`, {
                method: 'POST',
                body: { runsBat: 6, extraType: 'none', isWicket: false },
              })
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-60"
        >
          <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" /> Bowl 6
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() =>
            act('Manual WICKET recorded!', () =>
              apiRequest(`/api/matches/${match.id}/deliveries`, {
                method: 'POST',
                body: { runsBat: 0, extraType: 'none', isWicket: true, wicketType: 'bowled' },
              })
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 disabled:opacity-60"
        >
          <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" /> Bowl Wicket
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => act('Match reset to 0/0.', () => apiRequest(`/api/matches/${match.id}/reset`, { method: 'POST' }))}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-rose-500/50 hover:text-rose-200 disabled:opacity-60"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Reset Match
        </button>
      </div>

      {msg && <p className="mt-2 text-xs text-amber-200">{msg}</p>}
    </section>
  );
}
