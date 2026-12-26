import { Sparkles } from 'lucide-react';

function labelStyle(d) {
  if (d.isWicket) return 'bg-rose-500 text-white border-rose-400';
  if (d.runsBat === 6) return 'bg-emerald-500 text-slate-950 border-emerald-300';
  if (d.runsBat === 4) return 'bg-sky-500 text-slate-950 border-sky-300';
  if (d.extraType === 'wide' || d.extraType === 'no-ball')
    return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
  return 'bg-slate-800 text-slate-200 border-slate-700';
}

export default function CommentaryFeed({ deliveries }) {
  const ordered = [...deliveries].sort((a, b) => b.seq - a.seq);

  return (
    <section
      aria-label="Ball-by-ball commentary"
      className="flex min-h-[420px] flex-1 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 lg:absolute lg:inset-0 lg:min-h-0"
    >
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          <h2 className="text-sm font-bold text-white sm:text-base">Ball-by-Ball Commentary</h2>
        </div>
        <span className="text-xs text-slate-400">
          {ordered.length} {ordered.length === 1 ? 'delivery' : 'deliveries'} • Non-blocking AI
        </span>
      </div>

      <div className="scrollbar-thin max-h-[540px] flex-1 divide-y divide-slate-800/70 overflow-y-auto lg:max-h-none">
        {ordered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-400">
            Waiting for the first delivery from the match simulator...
          </div>
        ) : (
          ordered.map((d) => (
            <article
              key={d.seq}
              className="flex items-start gap-3 px-4 py-3.5 transition hover:bg-slate-800/30 sm:px-5"
            >
              <div className="flex w-12 shrink-0 flex-col items-center gap-1">
                <span
                  className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full border px-2 text-xs font-bold tabular-nums ${labelStyle(d)}`}
                >
                  {d.displayLabel}
                </span>
                <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                  {Math.max(0, d.overNumber - 1)}.{d.ballInOver}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-semibold text-white">
                    {d.bowler} to {d.batter}
                  </span>
                  <span className="text-slate-600">•</span>
                  <span className="font-mono text-[11px] text-slate-400">seq #{d.seq}</span>
                  {d.extraType && d.extraType !== 'none' && (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-300">
                      {d.extraType}
                    </span>
                  )}
                  {d.isWicket && (
                    <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-rose-300">
                      {d.wicketType || 'WICKET'}
                    </span>
                  )}
                </div>

                {d.commentary ? (
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-200">{d.commentary}</p>
                ) : (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs italic text-slate-500">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                    Generating AI commentary asynchronously...
                  </p>
                )}

                {d.commentarySource && (
                  <span className="mt-1 inline-block text-[10px] uppercase tracking-wider text-slate-500">
                    AI source: {d.commentarySource}
                  </span>
                )}
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
