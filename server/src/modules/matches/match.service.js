import { buildDeliveryLabel, calculateScoreboard } from './scoreboard.js';
import { generateBallCommentary } from '../ai/ai.service.js';

export function createMatchService(store, io, predictionService) {
  async function getMatchSnapshot(matchId) {
    const match = await store.findMatchById(matchId);
    if (!match) return null;
    const deliveries = await store.getDeliveries(matchId);
    const scoreboard = calculateScoreboard(match, deliveries);
    return {
      match,
      scoreboard,
      deliveries: deliveries.slice(-60),
      totalDeliveries: deliveries.length,
    };
  }

  async function recordDelivery(matchId, input) {
    const match = await store.findMatchById(matchId);
    if (!match) {
      const err = new Error('Match not found');
      err.status = 404;
      throw err;
    }

    const existingDeliveries = await store.getDeliveries(matchId);
    const prevScore = calculateScoreboard(match, existingDeliveries);

    if (prevScore.inningsDone) {
      const err = new Error('Innings is already completed');
      err.status = 409;
      throw err;
    }

    const extraType = input.extraType || 'none';
    const isLegal = extraType !== 'wide' && extraType !== 'no-ball';
    const runsBat = Number(input.runsBat || 0);
    const runsExtra =
      input.runsExtra !== undefined
        ? Number(input.runsExtra)
        : extraType === 'wide' || extraType === 'no-ball'
          ? 1
          : 0;
    const totalRuns = runsBat + runsExtra;
    const isWicket = Boolean(input.isWicket);

    const overNumber = Math.floor(prevScore.legalBalls / 6) + 1;
    const ballInOver = (prevScore.legalBalls % 6) + 1;

    // Pick batter/bowler from order if not supplied
    const defaultBatterIndex = Math.min(prevScore.wickets, Math.max(0, match.battingOrder.length - 1));
    const defaultBowlerIndex = (overNumber - 1) % Math.max(1, match.bowlingOrder.length);
    const batter = input.batter || match.battingOrder[defaultBatterIndex] || 'Batter';
    const bowler = input.bowler || match.bowlingOrder[defaultBowlerIndex] || 'Bowler';

    const seq = await store.nextMatchSeq(matchId);
    const displayLabel = buildDeliveryLabel({
      runsBat,
      runsExtra,
      extraType,
      isWicket,
    });

    const delivery = await store.createDelivery({
      matchId,
      seq,
      overNumber,
      ballInOver,
      isLegal,
      batter,
      bowler,
      runsBat,
      runsExtra,
      totalRuns,
      extraType,
      isWicket,
      wicketType: isWicket ? input.wicketType || 'caught' : null,
      dismissedBatter: isWicket ? input.dismissedBatter || batter : null,
      displayLabel,
      commentary: '',
      commentaryStatus: 'pending',
      commentarySource: '',
    });

    const allDeliveries = [...existingDeliveries, delivery];
    const scoreboard = calculateScoreboard(match, allDeliveries);

    if (scoreboard.inningsDone && match.status !== 'completed') {
      const resultText = match.target
        ? scoreboard.totalRuns >= match.target
          ? `${match.battingTeam} won by ${10 - scoreboard.wickets} wicket(s)`
          : `${match.bowlingTeam} won by ${match.target - scoreboard.totalRuns - 1} run(s)`
        : `${match.battingTeam} finished on ${scoreboard.totalRuns}/${scoreboard.wickets} (${scoreboard.overs})`;
      await store.updateMatch(matchId, { status: 'completed', resultText });
      match.status = 'completed';
      match.resultText = resultText;
    }

    // 1) IMMEDIATELY broadcast live delivery & scoreboard (<1s target, NEVER waits for AI!)
    if (io) {
      io.to(`match:${matchId}`).emit('ball:new', {
        matchId,
        seq: delivery.seq,
        delivery,
        scoreboard,
        match,
      });
    }

    // 2) If this legal ball completed an over, score predictions for that over
    const overCompleted = isLegal && ballInOver === 6;
    if (overCompleted && predictionService) {
      try {
        await predictionService.scoreOver(matchId, overNumber);
      } catch (err) {
        console.error('[Prediction] Failed to score over:', err.message);
      }
    }

    // 3) NON-BLOCKING asynchronous AI commentary generation
    const scoreText = `${scoreboard.totalRuns}/${scoreboard.wickets} (${scoreboard.overs})`;
    setImmediate(async () => {
      try {
        const result = await generateBallCommentary(delivery, { scoreText, matchTitle: match.title });
        const updated = await store.updateDeliveryCommentary(matchId, seq, {
          commentary: result.commentary,
          commentaryStatus: 'ready',
          commentarySource: result.source,
        });
        if (io && updated) {
          io.to(`match:${matchId}`).emit('ball:commentary', {
            matchId,
            seq,
            commentary: updated.commentary,
            commentaryStatus: 'ready',
            commentarySource: updated.commentarySource,
          });
        }
      } catch (err) {
        await store.updateDeliveryCommentary(matchId, seq, {
          commentaryStatus: 'failed',
        });
        console.error('[AI Commentary] async error:', err.message);
      }
    });

    return { delivery, scoreboard, match, overCompleted };
  }

  return { getMatchSnapshot, recordDelivery };
}
