/**
 * Always-live cricket ball simulator.
 * Generates realistic deliveries at least once every 3 seconds (default 2.5s).
 * Automatically restarts a fresh demo match after a short break when an innings ends.
 */
const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'caught behind', 'run out'];

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateRealisticDelivery(match, scoreboard) {
  const battingOrder = match.battingOrder || ['V. Kohli', 'R. Sharma', 'S. Gill', 'S. Yadav'];
  const bowlingOrder = match.bowlingOrder || ['P. Cummins', 'M. Starc', 'J. Hazlewood', 'A. Zampa'];

  const activeBatterIdx = Math.min(scoreboard.wickets, battingOrder.length - 1);
  const nextOverNum = Math.floor(scoreboard.legalBalls / 6) + 1;
  const bowler = bowlingOrder[(nextOverNum - 1) % bowlingOrder.length];
  const batter = battingOrder[activeBatterIdx];

  const roll = Math.random();

  // Weighted realistic T20 ball outcomes
  if (roll < 0.055) {
    return {
      batter,
      bowler,
      runsBat: 0,
      runsExtra: 0,
      extraType: 'none',
      isWicket: true,
      wicketType: pickRandom(WICKET_TYPES),
      dismissedBatter: batter,
    };
  }
  if (roll < 0.105) {
    return { batter, bowler, runsBat: 0, runsExtra: 1, extraType: 'wide', isWicket: false };
  }
  if (roll < 0.125) {
    return {
      batter,
      bowler,
      runsBat: Math.random() < 0.5 ? 0 : Math.random() < 0.65 ? 1 : 4,
      runsExtra: 1,
      extraType: 'no-ball',
      isWicket: false,
    };
  }
  if (roll < 0.15) {
    return { batter, bowler, runsBat: 0, runsExtra: 1, extraType: 'leg-bye', isWicket: false };
  }
  if (roll < 0.165) {
    return { batter, bowler, runsBat: 0, runsExtra: 1, extraType: 'bye', isWicket: false };
  }
  if (roll < 0.42) {
    return { batter, bowler, runsBat: 0, runsExtra: 0, extraType: 'none', isWicket: false };
  }
  if (roll < 0.72) {
    return { batter, bowler, runsBat: 1, runsExtra: 0, extraType: 'none', isWicket: false };
  }
  if (roll < 0.82) {
    return { batter, bowler, runsBat: 2, runsExtra: 0, extraType: 'none', isWicket: false };
  }
  if (roll < 0.925) {
    return { batter, bowler, runsBat: 4, runsExtra: 0, extraType: 'none', isWicket: false };
  }
  return { batter, bowler, runsBat: 6, runsExtra: 0, extraType: 'none', isWicket: false };
}

export function createBallSimulator({ store, matchService, io, intervalMs = 2500 }) {
  let timer = null;
  let running = false;
  let ticking = false;
  let activeMatchId = null;

  async function tick() {
    if (ticking || !activeMatchId) return;
    ticking = true;
    try {
      const snapshot = await matchService.getMatchSnapshot(activeMatchId);
      if (!snapshot) return;
      const { match, scoreboard } = snapshot;
      if (match.status === 'paused') return;

      if (scoreboard.inningsDone || match.status === 'completed') {
        // Keep demo always live: reset match after innings completes
        await store.clearMatchData(activeMatchId);
        const refreshed = await matchService.getMatchSnapshot(activeMatchId);
        if (io && refreshed) {
          io.to(`match:${activeMatchId}`).emit('match:reset', {
            matchId: activeMatchId,
            match: refreshed.match,
            scoreboard: refreshed.scoreboard,
          });
        }
        return;
      }

      const payload = generateRealisticDelivery(match, scoreboard);
      await matchService.recordDelivery(activeMatchId, payload);
    } catch (err) {
      console.error('[Simulator] tick error:', err.message);
    } finally {
      ticking = false;
    }
  }

  function start(matchId) {
    activeMatchId = matchId;
    if (running) return;
    running = true;
    timer = setInterval(tick, intervalMs);
    if (typeof timer.unref === 'function') timer.unref();
    console.log(`[Simulator] Running every ${intervalMs}ms for match ${matchId}`);
  }

  function stop() {
    running = false;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function setMatch(matchId) {
    activeMatchId = matchId;
  }

  function status() {
    return { running, intervalMs, activeMatchId };
  }

  return { start, stop, tick, setMatch, status };
}
