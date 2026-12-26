import { useState } from 'react';
import { RotateCw, Play } from 'lucide-react';

function getOutcomeMeta(d) {
  if (!d) {
    return {
      text: 'WAITING',
      sub: 'Next ball coming up',
      color: '#94a3b8',
      glow: 'rgba(148, 163, 184, 0.25)',
      bowlPath: 'M 105 90 Q 320 68 510 90',
      hitPath: null,
      ballColor: '#ef4444',
    };
  }
  if (d.isWicket) {
    return {
      text: 'WICKET!',
      sub: d.wicketType ? `${d.wicketType.toUpperCase()} • ${d.batter} OUT` : `${d.batter} OUT`,
      color: '#fb7185',
      glow: 'rgba(244, 63, 94, 0.45)',
      bowlPath: 'M 105 88 Q 305 64 524 88',
      hitPath: null,
      ballColor: '#f43f5e',
    };
  }
  if (d.extraType === 'wide') {
    return {
      text: 'WIDE BALL',
      sub: `+${d.totalRuns} extra`,
      color: '#fbbf24',
      glow: 'rgba(245, 158, 11, 0.35)',
      bowlPath: 'M 105 86 Q 310 105 535 130',
      hitPath: null,
      ballColor: '#fbbf24',
    };
  }
  if (d.extraType === 'no-ball') {
    return {
      text: 'NO BALL!',
      sub: d.runsBat > 0 ? `+${d.totalRuns} (free hit next)` : 'Overstep • +1 extra',
      color: '#f59e0b',
      glow: 'rgba(245, 158, 11, 0.4)',
      bowlPath: 'M 105 88 Q 310 60 508 88',
      hitPath: d.runsBat >= 4 ? 'M 508 88 Q 590 36 675 30' : 'M 508 88 Q 555 72 585 62',
      ballColor: '#f59e0b',
    };
  }
  if (d.runsBat === 6) {
    return {
      text: 'SIX! 6',
      sub: `${d.batter} launches it over the ropes`,
      color: '#34d399',
      glow: 'rgba(16, 185, 129, 0.5)',
      bowlPath: 'M 105 88 Q 300 66 502 88',
      hitPath: 'M 502 88 Q 590 -10 688 18',
      ballColor: '#34d399',
    };
  }
  if (d.runsBat === 4) {
    return {
      text: 'FOUR! 4',
      sub: `${d.batter} smashes it to the boundary`,
      color: '#38bdf8',
      glow: 'rgba(14, 165, 233, 0.45)',
      bowlPath: 'M 105 88 Q 310 68 502 88',
      hitPath: 'M 502 88 Q 600 94 688 106',
      ballColor: '#38bdf8',
    };
  }
  if (d.runsBat === 0 && d.totalRuns === 0) {
    return {
      text: 'DOT BALL',
      sub: `Tight bowling by ${d.bowler}`,
      color: '#cbd5e1',
      glow: 'rgba(148, 163, 184, 0.25)',
      bowlPath: 'M 105 88 Q 305 64 498 88',
      hitPath: null,
      ballColor: '#ef4444',
    };
  }
  return {
    text: `${d.totalRuns} RUN${d.totalRuns === 1 ? '' : 'S'}`,
    sub: d.extraType !== 'none' ? `${d.extraType} taken` : `${d.batter} rotates strike`,
    color: '#e2e8f0',
    glow: 'rgba(56, 189, 248, 0.25)',
    bowlPath: 'M 105 88 Q 305 66 502 88',
    hitPath: 'M 502 88 Q 545 64 590 54',
    ballColor: '#ef4444',
  };
}

export default function LivePitchAnimation({ delivery }) {
  const [replayCount, setReplayCount] = useState(0);
  const meta = getOutcomeMeta(delivery);
  const animKey = delivery ? `${delivery.seq}-${replayCount}` : 'idle';

  return (
    <section
      aria-label="Live ball delivery animation"
      className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-2 text-xs sm:text-sm">
          <Play className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          <span className="font-bold text-white">Live Ball Trajectory</span>
          {delivery && (
            <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
              seq #{delivery.seq} • Over {Math.max(0, delivery.overNumber - 1)}.{delivery.ballInOver}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {delivery && (
            <span className="hidden text-xs text-slate-400 sm:inline">
              <strong className="text-slate-200">{delivery.bowler}</strong> →{' '}
              <strong className="text-slate-200">{delivery.batter}</strong>
            </span>
          )}
          {delivery && (
            <button
              type="button"
              onClick={() => setReplayCount((c) => c + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950/70 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
            >
              <RotateCw className="h-3 w-3" aria-hidden="true" />
              Replay Ball
            </button>
          )}
        </div>
      </div>

      {/* Animated SVG cricket pitch */}
      <div className="relative bg-gradient-to-b from-emerald-950/70 via-emerald-900/35 to-slate-950/90 px-2 py-3 sm:px-4">
        <svg
          key={animKey}
          viewBox="0 0 700 170"
          className="h-36 w-full select-none sm:h-44"
          role="img"
          aria-label={
            delivery
              ? `${delivery.bowler} bowled to ${delivery.batter}: ${meta.text}`
              : 'Cricket pitch waiting for next delivery'
          }
        >
          <defs>
            <linearGradient id="pitchGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#a1805b" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#c4a275" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#a1805b" stopOpacity="0.45" />
            </linearGradient>
            <radialGradient id="impactGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={meta.color} stopOpacity="0.7" />
              <stop offset="100%" stopColor={meta.color} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Boundary rope on right */}
          <path
            d="M 668 8 Q 692 85 668 162"
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="2"
            strokeDasharray="6 5"
          />
          <text
            x="660"
            y="24"
            textAnchor="end"
            fill="rgba(226,232,240,0.45)"
            fontSize="9"
            fontWeight="700"
            letterSpacing="1"
          >
            BOUNDARY
          </text>

          {/* 22-yard pitch strip */}
          <rect
            x="82"
            y="58"
            width="468"
            height="58"
            rx="10"
            fill="url(#pitchGrad)"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="1.2"
          />

          {/* Popping & bowling creases */}
          <line x1="118" y1="54" x2="118" y2="120" stroke="rgba(255,255,255,0.6)" strokeWidth="2" />
          <line x1="494" y1="54" x2="494" y2="120" stroke="rgba(255,255,255,0.6)" strokeWidth="2" />

          {/* Bowler end stumps (left) */}
          <g stroke="#f8fafc" strokeWidth="2.4" strokeLinecap="round">
            <line x1="92" y1="100" x2="92" y2="74" />
            <line x1="97" y1="100" x2="97" y2="74" />
            <line x1="102" y1="100" x2="102" y2="74" />
          </g>

          {/* Bowler marker */}
          <circle cx="72" cy="88" r="10" fill="#0ea5e9" opacity="0.9" />
          <circle cx="72" cy="88" r="14" fill="none" stroke="#38bdf8" strokeWidth="1.5" opacity="0.4" />
          <text x="72" y="128" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontWeight="600">
            BOWLER
          </text>

          {/* Batter end stumps (right) — fly apart on wicket! */}
          <g
            stroke={delivery?.isWicket ? '#fb7185' : '#f8fafc'}
            strokeWidth="2.6"
            strokeLinecap="round"
          >
            <line
              x1="524"
              y1="102"
              x2="524"
              y2="72"
              className={delivery?.isWicket ? 'kb-stump-l' : ''}
            />
            <line
              x1="530"
              y1="102"
              x2="530"
              y2="72"
              className={delivery?.isWicket ? 'kb-stump-m' : ''}
            />
            <line
              x1="536"
              y1="102"
              x2="536"
              y2="72"
              className={delivery?.isWicket ? 'kb-stump-r' : ''}
            />
          </g>

          {/* Batter marker & swinging bat */}
          <circle cx="504" cy="112" r="9" fill="#10b981" opacity="0.9" />
          <line
            x1="504"
            y1="104"
            x2="504"
            y2="76"
            stroke="#fde68a"
            strokeWidth="4"
            strokeLinecap="round"
            className={delivery && delivery.extraType !== 'wide' ? 'kb-bat' : ''}
          />
          <text x="518" y="138" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontWeight="600">
            BATTER
          </text>

          {/* Faint dashed trajectory path */}
          {delivery && (
            <path
              d={meta.bowlPath}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
          )}

          {/* Bounce ring on good length */}
          {delivery && (
            <ellipse
              cx="352"
              cy="88"
              rx="14"
              ry="5"
              fill="none"
              stroke={meta.color}
              strokeWidth="1.8"
              className="kb-bounce"
            />
          )}

          {/* Bowled ball travelling down the pitch */}
          {delivery && (
            <g
              style={{
                offsetPath: `path("${meta.bowlPath}")`,
                offsetRotate: '0deg',
              }}
              className="kb-bowl-ball"
            >
              <circle r="7.5" fill={meta.ballColor} stroke="#fff" strokeWidth="1.4" />
              <circle r="11" fill="none" stroke={meta.color} strokeWidth="1.2" opacity="0.5" />
            </g>
          )}

          {/* Post-contact hit trajectory (4s, 6s, singles, etc.) */}
          {delivery && meta.hitPath && (
            <>
              <path
                d={meta.hitPath}
                fill="none"
                stroke={meta.color}
                strokeWidth="2"
                strokeDasharray="5 5"
                opacity="0.45"
              />
              <g
                style={{
                  offsetPath: `path("${meta.hitPath}")`,
                  offsetRotate: '0deg',
                }}
                className="kb-hit-ball"
              >
                <circle r="7" fill={meta.color} stroke="#fff" strokeWidth="1.4" />
              </g>
            </>
          )}

          {/* Impact ring pulse */}
          {delivery && (
            <circle
              cx={delivery.isWicket ? 530 : 504}
              cy="88"
              r="22"
              fill="url(#impactGlow)"
              className="kb-ring"
            />
          )}

          {/* Outcome burst label */}
          {delivery && (
            <g className="kb-burst">
              <rect
                x="275"
                y="12"
                width="150"
                height="34"
                rx="17"
                fill="rgba(15, 23, 42, 0.92)"
                stroke={meta.color}
                strokeWidth="1.8"
              />
              <text
                x="350"
                y="34"
                textAnchor="middle"
                fill={meta.color}
                fontSize="14"
                fontWeight="800"
                letterSpacing="0.8"
              >
                {meta.text}
              </text>
            </g>
          )}
        </svg>

        {delivery && (
          <div className="mt-1 flex items-center justify-center text-center text-xs text-slate-300">
            <span
              className="rounded-full border px-3 py-0.5 font-medium"
              style={{ borderColor: meta.glow, color: meta.color, background: 'rgba(2,6,23,0.6)' }}
            >
              {meta.sub}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
