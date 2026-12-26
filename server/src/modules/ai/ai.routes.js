import { Router } from 'express';
import { z } from 'zod';
import { calculateScoreboard } from '../matches/scoreboard.js';
import { askMatchQuestion } from './qa.service.js';

const askSchema = z.object({
  matchId: z.string().trim().min(1),
  question: z.string().trim().min(2, 'Please enter a question').max(240),
});

export function createAiRouter(store) {
  const router = Router();

  router.post('/ask', async (req, res, next) => {
    try {
      const parsed = askSchema.parse(req.body);
      const match = await store.findMatchById(parsed.matchId);
      if (!match) return res.status(404).json({ error: 'Match not found' });
      const deliveries = await store.getDeliveries(parsed.matchId);
      const scoreboard = calculateScoreboard(match, deliveries);

      const response = await askMatchQuestion(parsed.question, match, scoreboard, deliveries);
      return res.json(response);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
