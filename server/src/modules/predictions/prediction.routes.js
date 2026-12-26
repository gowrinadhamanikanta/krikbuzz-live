import { Router } from 'express';
import { z } from 'zod';

const createPredictionSchema = z.object({
  matchId: z.string().trim().min(1),
  overNumber: z.number().int().positive(),
  bucket: z.enum(['0-5', '6-10', '11+']),
});

export function createPredictionRouter(store, predictionService, { requireAuth }) {
  const router = Router();

  router.post('/', requireAuth, async (req, res, next) => {
    try {
      const parsed = createPredictionSchema.parse(req.body);
      const prediction = await predictionService.submitPrediction({
        matchId: parsed.matchId,
        user: req.user,
        overNumber: parsed.overNumber,
        bucket: parsed.bucket,
      });
      return res.status(201).json({ prediction });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/me', requireAuth, async (req, res, next) => {
    try {
      const matchId = String(req.query.matchId || '').trim();
      if (!matchId) return res.status(400).json({ error: 'matchId query parameter is required' });
      const predictions = await store.getPredictionsForUser(matchId, req.user.id);
      return res.json({ predictions });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/leaderboard', async (_req, res, next) => {
    try {
      const users = await store.getLeaderboard(20);
      const leaderboard = users.map((u, idx) => ({
        rank: idx + 1,
        id: u.id,
        name: u.name,
        points: u.points || 0,
        exactHits: u.exactHits || 0,
        adjacentHits: u.adjacentHits || 0,
        totalPredictions: u.totalPredictions || 0,
      }));
      return res.json({ leaderboard });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
