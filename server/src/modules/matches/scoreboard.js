/**
 * Pure deterministic cricket scoreboard & statistics calculator.
 * All numbers are derived strictly from stored sequenced deliveries.
 */
export function formatOvers(legalBalls) {
  const safe = Math.max(0, Number(legalBalls) || 0);
  const completed = Math.floor(safe / 6);
  const remainder = safe % 6;
  return `${completed}.${remainder}`;
}

export function computeBucket(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function bucketIndex(bucket) {
  if (bucket === '0-5') return 0;
  if (bucket === '6-10') return 1;
  return 2;
}

export function buildDeliveryLabel({ runsBat, runsExtra, extraType, isWicket }) {
  if (isWicket) {
    if (extraType === 'no-ball') return 'W+nb';
    if (extraType === 'wide') return 'W+wd';
    return 'W';
  }
  if (extraType === 'wide') return runsExtra > 1 ? `${runsExtra}wd` : 'wd';
  if (extraType === 'no-ball') return runsBat > 0 ? `${runsBat}nb` : 'nb';
  if (extraType === 'bye') return `${runsExtra}b`;
  if (extraType === 'leg-bye') return `${runsExtra}lb`;
  return String(runsBat);
}

export function calculateScoreboard(match, deliveries = []) {
  const ordered = [...deliveries].sort((a, b) => a.seq - b.seq);

  let totalRuns = 0;
  let wickets = 0;
  let legalBalls = 0;
  let fours = 0;
  let sixes = 0;
  let extras = { total: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0 };

  const battersMap = new Map();
  const bowlersMap = new Map();
  const oversMap = new Map();
  const fallOfWickets = [];

  for (const d of ordered) {
    const batRuns = Number(d.runsBat) || 0;
    const extraRuns = Number(d.runsExtra) || 0;
    const ballTotal = Number(d.totalRuns ?? batRuns + extraRuns);

    totalRuns += ballTotal;
    if (d.isLegal) legalBalls += 1;
    if (batRuns === 4) fours += 1;
    if (batRuns === 6) sixes += 1;

    if (extraRuns > 0 || d.extraType !== 'none') {
      extras.total += extraRuns;
      if (d.extraType === 'wide') extras.wides += extraRuns;
      else if (d.extraType === 'no-ball') extras.noBalls += extraRuns;
      else if (d.extraType === 'bye') extras.byes += extraRuns;
      else if (d.extraType === 'leg-bye') extras.legByes += extraRuns;
    }

    // Batter stats
    if (!battersMap.has(d.batter)) {
      battersMap.set(d.batter, {
        name: d.batter,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        out: false,
        dismissal: 'not out',
        strikeRate: 0,
      });
    }
    const bat = battersMap.get(d.batter);
    bat.runs += batRuns;
    if (d.extraType !== 'wide') {
      bat.balls += 1;
    }
    if (batRuns === 4) bat.fours += 1;
    if (batRuns === 6) bat.sixes += 1;

    // Bowler stats
    if (!bowlersMap.has(d.bowler)) {
      bowlersMap.set(d.bowler, {
        name: d.bowler,
        legalBalls: 0,
        overs: '0.0',
        runs: 0,
        wickets: 0,
        wides: 0,
        noBalls: 0,
        economy: 0,
      });
    }
    const bowl = bowlersMap.get(d.bowler);
    if (d.isLegal) bowl.legalBalls += 1;
    // Byes & leg-byes do not count against bowler runs
    if (d.extraType !== 'bye' && d.extraType !== 'leg-bye') {
      bowl.runs += ballTotal;
    }
    if (d.extraType === 'wide') bowl.wides += extraRuns;
    if (d.extraType === 'no-ball') bowl.noBalls += 1;

    if (d.isWicket) {
      wickets += 1;
      if (d.wicketType !== 'run out') {
        bowl.wickets += 1;
      }
      const victim = d.dismissedBatter || d.batter;
      if (!battersMap.has(victim)) {
        battersMap.set(victim, {
          name: victim,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          out: true,
          dismissal: d.wicketType || 'out',
          strikeRate: 0,
        });
      } else {
        const vb = battersMap.get(victim);
        vb.out = true;
        vb.dismissal = d.wicketType ? `${d.wicketType} b ${d.bowler}` : `b ${d.bowler}`;
      }
      fallOfWickets.push({
        wicketNumber: wickets,
        batter: victim,
        score: totalRuns,
        over: formatOvers(legalBalls),
        seq: d.seq,
      });
    }

    // Over summary
    const ovNum = d.overNumber;
    if (!oversMap.has(ovNum)) {
      oversMap.set(ovNum, {
        overNumber: ovNum,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        balls: [],
        bowler: d.bowler,
        completed: false,
      });
    }
    const ov = oversMap.get(ovNum);
    ov.runs += ballTotal;
    if (d.isWicket) ov.wickets += 1;
    if (d.isLegal) ov.legalBalls += 1;
    ov.balls.push(d.displayLabel);
    if (ov.legalBalls >= 6) ov.completed = true;
  }

  const batters = [...battersMap.values()].map((b) => ({
    ...b,
    strikeRate: b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0,
  }));

  const bowlers = [...bowlersMap.values()].map((bw) => ({
    ...bw,
    overs: formatOvers(bw.legalBalls),
    economy: bw.legalBalls > 0 ? Number((bw.runs / (bw.legalBalls / 6)).toFixed(2)) : 0,
  }));

  const oversSummary = [...oversMap.values()]
    .sort((a, b) => a.overNumber - b.overNumber)
    .map((ov) => ({
      ...ov,
      bucket: ov.completed ? computeBucket(ov.runs) : null,
    }));

  const overs = formatOvers(legalBalls);
  const runRate = legalBalls > 0 ? Number((totalRuns / (legalBalls / 6)).toFixed(2)) : 0;
  const maxOvers = match?.maxOvers || 20;
  const maxLegalBalls = maxOvers * 6;
  const completedOvers = Math.floor(legalBalls / 6);
  const inningsDone = wickets >= 10 || legalBalls >= maxLegalBalls;

  // currentOverInProgress is 0 if before first ball or right after an over finished
  const inProgress = legalBalls % 6 !== 0 && !inningsDone;
  const currentOverNumber = inningsDone
    ? completedOvers
    : inProgress
      ? completedOvers + 1
      : completedOvers;
  const nextPredictionOver = inningsDone
    ? null
    : inProgress
      ? completedOvers + 2
      : completedOvers + 1;

  // Guard against predicting beyond maxOvers
  const validNextPredictionOver =
    nextPredictionOver && nextPredictionOver <= maxOvers ? nextPredictionOver : null;

  const topScorer = [...batters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0] || null;
  const topWicketTaker =
    [...bowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0] || null;

  const currentBall = ordered[ordered.length - 1] || null;

  // Previous score (right before the latest delivery) so fans can verify the change
  let previousScore = null;
  if (ordered.length > 0) {
    const prevLegal = currentBall.isLegal ? legalBalls - 1 : legalBalls;
    const prevRuns = totalRuns - Number(currentBall.totalRuns ?? (Number(currentBall.runsBat) || 0) + (Number(currentBall.runsExtra) || 0));
    const prevWickets = currentBall.isWicket ? wickets - 1 : wickets;
    previousScore = {
      totalRuns: Math.max(0, prevRuns),
      wickets: Math.max(0, prevWickets),
      legalBalls: Math.max(0, prevLegal),
      overs: formatOvers(Math.max(0, prevLegal)),
      deltaRuns: Number(currentBall.totalRuns ?? 0),
      wasWicket: Boolean(currentBall.isWicket),
      label: currentBall.displayLabel,
    };
  }

  // Keep recent balls compact (last 6 deliveries)
  const recentBalls = ordered.slice(-6).map((d) => ({
    seq: d.seq,
    overNumber: d.overNumber,
    label: d.displayLabel,
    isWicket: d.isWicket,
    runsBat: d.runsBat,
    extraType: d.extraType,
    totalRuns: d.totalRuns,
  }));

  const currentOverObj =
    oversSummary.find((o) => !o.completed) || oversSummary[oversSummary.length - 1] || null;

  const target = match?.target ?? null;
  const runsNeeded = target ? Math.max(0, target - totalRuns) : null;
  const ballsRemaining = Math.max(0, maxLegalBalls - legalBalls);
  const requiredRunRate =
    target && ballsRemaining > 0
      ? Number((runsNeeded / (ballsRemaining / 6)).toFixed(2))
      : null;

  return {
    matchId: match?.id || '',
    totalRuns,
    wickets,
    legalBalls,
    overs,
    maxOvers,
    runRate,
    requiredRunRate,
    target,
    runsNeeded,
    ballsRemaining,
    fours,
    sixes,
    extras,
    lastSeq: ordered.length ? ordered[ordered.length - 1].seq : 0,
    totalDeliveries: ordered.length,
    completedOvers,
    currentOverNumber,
    overInProgress: inProgress,
    nextPredictionOver: validNextPredictionOver,
    inningsDone,
    currentStriker: currentBall?.batter || match?.battingOrder?.[0] || null,
    currentBowler: currentBall?.bowler || match?.bowlingOrder?.[0] || null,
    previousScore,
    recentBalls,
    currentOverBalls: currentOverObj ? currentOverObj.balls : [],
    currentOverRuns: currentOverObj ? currentOverObj.runs : 0,
    oversSummary,
    batters,
    bowlers,
    topScorer,
    topWicketTaker,
    fallOfWickets,
  };
}
