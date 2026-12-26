import { Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Leaderboard({ entries }) {
  const { user } = useAuth();

  return (
    <section
      aria-label="Prediction Leaderboard"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white sm:text-base">
          <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
          Leaderboard
        </h2>
        <span className="text-[11px] text-slate-400">Exact 10 • Adj 3</span>
      </div>

      {entries.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-400">No fan rankings yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-2 font-medium">#</th>
                <th className="py-2 pr-2 font-medium">Fan</th>
                <th className="py-2 pr-2 text-right font-medium">Exact</th>
                <th className="py-2 pr-2 text-right font-medium">Adj</th>
                <th className="py-2 text-right font-medium">Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {entries.map((row) => {
                const isMe = user && row.id === user.id;
                return (
                  <tr
                    key={row.id}
                    className={isMe ? 'bg-emerald-500/10 text-emerald-100' : 'text-slate-200'}
                  >
                    <td className="py-2.5 pr-2 font-bold tabular-nums">
                      {row.rank === 1
                        ? '🥇'
                        : row.rank === 2
                          ? '🥈'
                          : row.rank === 3
                            ? '🥉'
                            : row.rank}
                    </td>
                    <td className="py-2.5 pr-2 font-medium">
                      {row.name}
                      {isMe && (
                        <span className="ml-1.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          YOU
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-2 text-right tabular-nums text-emerald-400">
                      {row.exactHits}
                    </td>
                    <td className="py-2.5 pr-2 text-right tabular-nums text-amber-300">
                      {row.adjacentHits}
                    </td>
                    <td className="py-2.5 text-right font-bold tabular-nums text-white">
                      {row.points}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
