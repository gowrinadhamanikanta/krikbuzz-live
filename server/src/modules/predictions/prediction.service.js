import { bucketIndex, computeBucket } from '../matches/scoreboard.js';

export const VALID_BUCKETS = ['0-5', '6-10', '11+'];

/**
 * PDF scoring rule:
 * - 10 points for exact bucket prediction
 * - 3 points for adjacent bucket prediction
 * - 0 points otherwise
 */
export function calculatePredictionPoints(predictedBucket, actualBucket) {
  const diff = Math.abs(bucketIndex(predictedBucket) - bucketIndex(actualBucket));
  if (diff === 0) return { points: 10, outcome: 'exact' };
  if (diff === 1) return { points: 3, outcome: 'adjacent' };
  return { points: 0, outcome: 'miss' };
}

export function createPredictionService(store, io) {
  async function submitPrediction({ matchId, user, overNumber, bucket }) {
    const match = await store.findMatchById(matchId);
    if (!match) {
      const err = new Error('Match not found');
      err.status = 404;
      throw err;
    }
    if (!VALID_BUCKETS.includes(bucket)) {
      const err = new Error(`Invalid bucket. Must be one of: ${VALID_BUCKETS.join(', ')}`);
      err.status = 400;
      throw err;
    }
    if (overNumber < 1 || overNumber > (match.maxOvers || 20)) {
      const err = new Error(`overNumber must be between 1 and ${match.maxOvers || 20}`);
      err.status = 400;
      throw err;
    }

    const deliveries = await store.getDeliveries(matchId);
    const legalBalls = deliveries.filter((d) => d.isLegal).length;
    const completedOvers = Math.floor(legalBalls / 6);
    const overInProgress = legalBalls % 6 !== 0;

    // An over is locked the moment its first ball is bowled (or if it already completed).
    const firstAllowedOver = overInProgress ? completedOvers + 2 : completedOvers + 1;
    if (overNumber < firstAllowedOver) {
      const err = new Error(
        `Predictions for over ${overNumber} are locked because that over has already started. Predict over ${firstAllowedOver} or later.`
      );
      err.status = 409;
      throw err;
    }

    const existing = await store.findPrediction(matchId, overNumber, user.id);
    if (existing) {
      const err = new Error(`You have already submitted a prediction for over ${overNumber}.`);
      err.status = 409;
      throw err;
    }

    try {
      return await store.createPrediction({
        matchId,
        userId: user.id,
        userName: user.name,
        overNumber,
        bucket,
      });
    } catch (e) {
      if (e.code === 11000) {
        const err = new Error(`You have already submitted a prediction for over ${overNumber}.`);
        err.status = 409;
        throw err;
      }
      throw e;
    }
  }

  async function scoreOver(matchId, overNumber) {
    const overDeliveries = await store.getDeliveriesForOver(matchId, overNumber);
    if (!overDeliveries.length) return [];

    const actualRuns = overDeliveries.reduce((sum, d) => sum + (Number(d.totalRuns) || 0), 0);
    const actualBucket = computeBucket(actualRuns);
    const pending = await store.getPendingPredictionsForOver(matchId, overNumber);
    if (!pending.length) return [];

    const scored = [];
    for (const pred of pending) {
      const { points, outcome } = calculatePredictionPoints(pred.bucket, actualBucket);
      const updated = await store.updatePrediction(pred.id, {
        status: 'scored',
        actualRuns,
        actualBucket,
        pointsAwarded: points,
        outcome,
      });
      await store.incrementUserScore(pred.userId, {
        points,
        exact: outcome === 'exact' ? 1 : 0,
        adjacent: outcome === 'adjacent' ? 1 : 0,
        predictions: 1,
      });
      scored.push(updated);
    }

    const leaderboard = await store.getLeaderboard(20);
    if (io) {
      io.to(`match:${matchId}`).emit('prediction:scored', {
        matchId,
        overNumber,
        actualRuns,
        actualBucket,
        scoredCount: scored.length,
        results: scored,
      });
      io.emit('leaderboard:update', {
        leaderboard: leaderboard.map((u, idx) => ({
          rank: idx + 1,
          id: u.id,
          name: u.name,
          points: u.points,
          exactHits: u.exactHits,
          adjacentHits: u.adjacentHits,
          totalPredictions: u.totalPredictions,
        })),
      });
    }

    return scored;
  }

  return { submitPrediction, scoreOver };
}
