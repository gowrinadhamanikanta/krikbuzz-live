import { useState } from 'react';
import { Lock, Target, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../lib/api.js';

const BUCKETS = [
  { id: '0-5', label: '0–5 runs', hint: 'Tight over' },
  { id: '6-10', label: '6–10 runs', hint: 'Steady over' },
  { id: '11+', label: '11+ runs', hint: 'Big over' },
];

export default function PredictionPanel({
  matchId,
  scoreboard,
  myPredictions,
  onPredictionCreated,
  onRequireAuth,
}) {
  const { user } = useAuth();
  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const nextOver = scoreboard?.nextPredictionOver;
  const existingForNext = nextOver
    ? myPredictions.find((p) => p.overNumber === nextOver)
    : null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!user) {
      onRequireAuth();
      return;
    }
    if (!nextOver) return;

    setSubmitting(true);
    try {
      const data = await apiRequest('/api/predictions', {
        method: 'POST',
        body: { matchId, overNumber: nextOver, bucket: selectedBucket },
      });
      setSuccess(`Locked ${selectedBucket} runs for Over ${nextOver}!`);
      onPredictionCreated(data.prediction);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-label="Match Predictions"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-white sm:text-base">
            <Target className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Next Over Prediction
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Exact bucket: <span className="font-semibold text-emerald-300">10 pts</span> • Adjacent:{' '}
            <span className="font-semibold text-amber-300">3 pts</span>
          </p>
        </div>
        {nextOver && (
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-300">
            Over {nextOver} Open
          </span>
        )}
      </div>

      {!nextOver ? (
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/50 p-4 text-center text-xs text-slate-400">
          No upcoming over available for predictions right now.
        </div>
      ) : existingForNext ? (
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-3.5 text-sm text-emerald-200">
          <Lock className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              Locked for Over {nextOver}: <span className="text-white">{existingForNext.bucket} runs</span>
            </p>
            <p className="text-xs text-emerald-300/80">
              One prediction per fan per over. Auto-scored when Over {nextOver} finishes.
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <fieldset>
            <legend className="sr-only">Choose run bucket for over {nextOver}</legend>
            <div className="grid grid-cols-3 gap-2">
              {BUCKETS.map((b) => {
                const active = selectedBucket === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBucket(b.id)}
                    aria-pressed={active}
                    className={`rounded-xl border px-2 py-3 text-center transition ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/20 text-white shadow-sm shadow-emerald-900/40'
                        : 'border-slate-700 bg-slate-950/50 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <p className="text-sm font-bold">{b.label}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">{b.hint}</p>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {error && (
            <p role="alert" className="rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}
          {success && (
            <p role="status" className="flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-2 text-xs text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {user
              ? submitting
                ? 'Locking prediction...'
                : `Lock ${selectedBucket} for Over ${nextOver}`
              : 'Log in to Predict'}
          </button>
        </form>
      )}

      {/* Recent prediction history */}
      {myPredictions.length > 0 && (
        <div className="mt-4 border-t border-slate-800 pt-3">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
            Your Recent Predictions
          </h3>
          <div className="space-y-1.5">
            {myPredictions.slice(0, 5).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg bg-slate-950/50 px-3 py-2 text-xs"
              >
                <span className="font-medium text-slate-200">
                  Over {p.overNumber}: <span className="font-bold text-white">{p.bucket}</span>
                </span>
                {p.status === 'scored' ? (
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${
                      p.outcome === 'exact'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : p.outcome === 'adjacent'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    Actual {p.actualRuns} ({p.actualBucket}) • +{p.pointsAwarded} pts
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Pending
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
