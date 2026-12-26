import { ShieldCheck, LogOut, UserCircle2, WifiOff, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Header({
  connectionState,
  lastSeq,
  onNavigate,
  onSimulateDisconnect,
  disconnectCountdown,
}) {
  const { user, logout } = useAuth();

  const statusBadge = {
    live: {
      label: 'LIVE',
      classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
      dot: 'bg-emerald-400 animate-pulse',
    },
    replaying: {
      label: 'SYNCING',
      classes: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
      dot: 'bg-amber-400 animate-ping',
    },
    offline: {
      label: 'OFFLINE',
      classes: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
      dot: 'bg-rose-400',
    },
    connecting: {
      label: 'CONNECTING',
      classes: 'bg-slate-700/60 text-slate-300 border-slate-600',
      dot: 'bg-slate-400 animate-pulse',
    },
  }[connectionState] || {
    label: 'CONNECTING',
    classes: 'bg-slate-700/60 text-slate-300 border-slate-600',
    dot: 'bg-slate-400',
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <img
            src="/favicon.png"
            alt="Krikbuzz Live logo"
            className="h-9 w-9 rounded-xl border border-slate-700/80 object-cover shadow-lg shadow-slate-950/60"
          />
          <div>
            <h1 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
              Krikbuzz <span className="text-emerald-400">Live</span>
            </h1>
            <p className="hidden text-xs text-slate-400 sm:block">
              Real-Time Cricket Match Centre with AI
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusBadge.classes}`}
            role="status"
            aria-live="polite"
            title={`Last received sequence number: #${lastSeq}`}
          >
            <span className={`h-2 w-2 rounded-full ${statusBadge.dot}`} aria-hidden="true" />
            <span>{statusBadge.label}</span>
            <span className="hidden text-[11px] opacity-80 sm:inline">#{lastSeq}</span>
          </div>

          <button
            type="button"
            onClick={onSimulateDisconnect}
            disabled={disconnectCountdown > 0}
            className="hidden items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-amber-500/50 hover:text-amber-300 disabled:cursor-not-allowed disabled:opacity-60 md:inline-flex"
            title="Temporarily disconnect WebSocket for 5s and replay missed balls in sequence order"
          >
            {disconnectCountdown > 0 ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-amber-400" aria-hidden="true" />
                Reconnecting ({disconnectCountdown}s)
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                Test Replay
              </>
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <div className="hidden items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-xs sm:flex">
                {user.role === 'admin' ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                ) : (
                  <UserCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                )}
                <span className="font-medium text-white">{user.name}</span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                  {user.role}
                </span>
                <span className="font-semibold text-emerald-400">{user.points} pts</span>
              </div>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/50 hover:text-rose-300"
                aria-label="Log out"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <a
                href="/login"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/login');
                }}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
              >
                Log in
              </a>
              <a
                href="/register"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/register');
                }}
                className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                Sign up
              </a>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
