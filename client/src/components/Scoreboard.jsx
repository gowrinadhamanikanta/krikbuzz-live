import { MapPin, Trophy, Zap } from 'lucide-react';

function ballBadgeClass(ball) {
  if (ball.isWicket) return 'bg-rose-500 text-white border-rose-400';
  if (ball.runsBat === 6) return 'bg-emerald-500 text-slate-950 border-emerald-300 font-extrabold';
  if (ball.runsBat === 4) return 'bg-sky-500 text-slate-950 border-sky-300 font-bold';
  if (ball.extraType === 'wide' || ball.extraType === 'no-ball')
    return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
  if (ball.totalRuns === 0) return 'bg-slate-800 text-slate-400 border-slate-700';
  return 'bg-slate-700/80 text-white border-slate-600';
}

export default function Scoreboard({ match, scoreboard }) {
  if (!match || !scoreboard) {
    return (
      <section className="animate-pulse rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="h-5 w-48 rounded bg-slate-800" />
        <div className="mt-4 h-12 w-36 rounded bg-slate-800" />
        <div className="mt-4 h-4 w-full rounded bg-slate-800" />
      </section>
    );
  }

  const strikerStats = scoreboard.batters?.find((b) => b.name === scoreboard.currentStriker);
  const bowlerStats = scoreboard.bowlers?.find((bw) => bw.name === scoreboard.currentBowler);

  return (
    <section
      aria-label="Live Match Scoreboard"
      className="overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/35 shadow-xl"
    >
      {/* Top match strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-950/40 px-4 py-2.5 text-xs text-slate-300 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            {match.series || 'Live T20'}
          </span>
          <span className="text-slate-600">•</span>
          <span className="font-medium text-white">{match.title}</span>
        </div>
        <div className="flex items-center gap-1.5 text-slate-400">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{match.venue}</span>
        </div>
      </div>

      <div className="p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          {/* Main Score with aria-live for screen readers */}
          <div>
            <div className="mb-1 flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {match.battingTeam} vs {match.bowlingTeam}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                  match.status === 'live'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : match.status === 'paused'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-slate-700 text-slate-200'
                }`}
              >
                {match.status}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-3" aria-live="polite" aria-atomic="true">
              <span className="text-4xl font-extrabold tracking-tight text-white tabular-nums sm:text-5xl">
                {scoreboard.totalRuns}/{scoreboard.wickets}
              </span>
              <span className="text-lg font-semibold text-slate-300 tabular-nums sm:text-xl">
                ({scoreboard.overs} / {scoreboard.maxOvers} ov)
              </span>
            </div>

            {scoreboard.previousScore && (
              <div className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-xs text-slate-300 tabular-nums">
                <span className="font-medium text-slate-400">Before:</span>
                <span className="font-semibold text-slate-200">
                  {scoreboard.previousScore.totalRuns}/{scoreboard.previousScore.wickets}{' '}
                  ({scoreboard.previousScore.overs})
                </span>
                <span className="text-slate-600">→</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                    scoreboard.previousScore.wasWicket
                      ? 'bg-rose-500/20 text-rose-300'
                      : scoreboard.previousScore.deltaRuns >= 4
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-800 text-slate-200'
                  }`}
                >
                  {scoreboard.previousScore.wasWicket
                    ? 'WICKET'
                    : `+${scoreboard.previousScore.deltaRuns} (${scoreboard.previousScore.label})`}
                </span>
              </div>
            )}

            {match.resultText ? (
              <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-amber-300">
                <Trophy className="h-4 w-4" aria-hidden="true" />
                {match.resultText}
              </p>
            ) : scoreboard.target ? (
              <p className="mt-2 text-sm text-emerald-300">
                Target <span className="font-bold">{scoreboard.target}</span> • Need{' '}
                <span className="font-bold">{scoreboard.runsNeeded}</span> runs from{' '}
                <span className="font-bold">{scoreboard.ballsRemaining}</span> balls
              </p>
            ) : (
              <p className="mt-2 text-sm text-slate-400">First innings in progress</p>
            )}
          </div>

          {/* Key metrics grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950/50 px-3.5 py-2.5">
              <p className="text-[11px] font-medium uppercase text-slate-400">CRR</p>
              <p className="mt-0.5 text-lg font-bold text-white tabular-nums">
                {scoreboard.runRate.toFixed(2)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/50 px-3.5 py-2.5">
              <p className="text-[11px] font-medium uppercase text-slate-400">RRR</p>
              <p className="mt-0.5 text-lg font-bold text-emerald-400 tabular-nums">
                {scoreboard.requiredRunRate !== null ? scoreboard.requiredRunRate.toFixed(2) : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/50 px-3.5 py-2.5">
              <p className="text-[11px] font-medium uppercase text-slate-400">4s / 6s</p>
              <p className="mt-0.5 text-lg font-bold text-white tabular-nums">
                {scoreboard.fours} / {scoreboard.sixes}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/50 px-3.5 py-2.5">
              <p className="text-[11px] font-medium uppercase text-slate-400">Extras</p>
              <p className="mt-0.5 text-lg font-bold text-amber-300 tabular-nums">
                {scoreboard.extras?.total || 0}
              </p>
            </div>
          </div>
        </div>

        {/* Active batter & bowler */}
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-800/80 pt-4 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-xl bg-slate-950/40 px-3.5 py-2.5 text-sm">
            <div>
              <span className="text-[11px] font-semibold uppercase text-slate-400">On Strike</span>
              <p className="font-semibold text-white">
                {scoreboard.currentStriker || 'Waiting for first ball'}
              </p>
            </div>
            {strikerStats && (
              <div className="text-right tabular-nums">
                <p className="font-bold text-white">
                  {strikerStats.runs} <span className="text-xs font-normal text-slate-400">({strikerStats.balls})</span>
                </p>
                <p className="text-xs text-slate-400">SR {strikerStats.strikeRate}</p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-950/40 px-3.5 py-2.5 text-sm">
            <div>
              <span className="text-[11px] font-semibold uppercase text-slate-400">Bowling</span>
              <p className="font-semibold text-white">
                {scoreboard.currentBowler || 'Waiting for first ball'}
              </p>
            </div>
            {bowlerStats && (
              <div className="text-right tabular-nums">
                <p className="font-bold text-white">
                  {bowlerStats.wickets}-{bowlerStats.runs}{' '}
                  <span className="text-xs font-normal text-slate-400">({bowlerStats.overs})</span>
                </p>
                <p className="text-xs text-slate-400">Econ {bowlerStats.economy}</p>
              </div>
            )}
          </div>
        </div>

        {/* Compact recent balls strip (last 6 balls) */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
            Recent Balls (Last 6):
          </span>
          {scoreboard.recentBalls?.length ? (
            scoreboard.recentBalls.slice(-6).map((b) => (
              <span
                key={b.seq}
                title={`Seq #${b.seq} • Over ${b.overNumber}`}
                className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full border px-2 text-xs font-semibold tabular-nums ${ballBadgeClass(b)}`}
              >
                {b.label}
              </span>
            ))
          ) : (
            <span className="text-xs text-slate-500">First ball coming up...</span>
          )}
        </div>
      </div>
    </section>
  );
}
