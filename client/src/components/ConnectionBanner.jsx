import { AlertTriangle, CheckCircle2, WifiOff } from 'lucide-react';

export default function ConnectionBanner({
  connectionState,
  replayNotice,
  disconnectCountdown,
  onSimulateDisconnect,
}) {
  if (connectionState === 'offline') {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-2.5 text-xs text-rose-200 sm:text-sm"
      >
        <div className="flex items-center gap-2">
          <WifiOff className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
          <span>
            Connection lost.{' '}
            {disconnectCountdown > 0
              ? `Simulated offline test — reconnecting in ${disconnectCountdown}s and replaying all missed balls...`
              : 'Trying to reconnect and replay any missed deliveries in order...'}
          </span>
        </div>
      </div>
    );
  }

  if (replayNotice) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200 sm:text-sm"
      >
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>{replayNotice}</span>
        </div>
      </div>
    );
  }

  if (connectionState === 'replaying') {
    return (
      <div
        role="status"
        className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/40 px-4 py-2.5 text-xs text-amber-200 sm:text-sm"
      >
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
        <span>Replaying missed balls in sequence order before resuming live feed...</span>
      </div>
    );
  }

  return (
    <div className="flex md:hidden">
      <button
        type="button"
        onClick={onSimulateDisconnect}
        className="w-full rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-amber-500/40 hover:text-amber-300"
      >
        Simulate 5s Disconnect &amp; Sequence Replay
      </button>
    </div>
  );
}
