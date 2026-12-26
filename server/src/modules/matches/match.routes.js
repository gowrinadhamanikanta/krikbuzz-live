import { Router } from 'express';
import { z } from 'zod';
import { DEFAULT_BATTING_ORDER, DEFAULT_BOWLING_ORDER } from '../../utils/seed.js';

const deliverySchema = z.object({
  batter: z.string().trim().min(1).optional(),
  bowler: z.string().trim().min(1).optional(),
  runsBat: z.number().int().min(0).max(6).default(0),
  runsExtra: z.number().int().min(0).max(5).optional(),
  extraType: z.enum(['none', 'wide', 'no-ball', 'bye', 'leg-bye']).default('none'),
  isWicket: z.boolean().default(false),
  wicketType: z.string().trim().max(40).optional(),
  dismissedBatter: z.string().trim().max(60).optional(),
});

const createMatchSchema = z.object({
  title: z.string().trim().min(3).max(120),
  venue: z.string().trim().min(3).max(120).default('M. Chinnaswamy Stadium, Bengaluru'),
  battingTeam: z.string().trim().min(2).max(60),
  bowlingTeam: z.string().trim().min(2).max(60),
  maxOvers: z.number().int().min(1).max(50).default(20),
  target: z.number().int().positive().nullable().optional(),
});

export function createMatchRouter(store, matchService, simulator, io, { requireRole }) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const matches = await store.listMatches();
      const items = await Promise.all(
        matches.map(async (m) => {
          const snap = await matchService.getMatchSnapshot(m.id);
          return {
            match: m,
            scoreboard: snap?.scoreboard || null,
          };
        })
      );
      return res.json({ matches: items, simulator: simulator?.status() || null });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const snap = await matchService.getMatchSnapshot(req.params.id);
      if (!snap) return res.status(404).json({ error: 'Match not found' });
      return res.json(snap);
    } catch (err) {
      return next(err);
    }
  });

  // HTTP replay endpoint matching Socket.IO sequence catch-up contract
  router.get('/:id/deliveries', async (req, res, next) => {
    try {
      const match = await store.findMatchById(req.params.id);
      if (!match) return res.status(404).json({ error: 'Match not found' });
      const afterSeq = Math.max(0, Number(req.query.afterSeq || 0));
      const limit = req.query.limit ? Math.min(200, Math.max(1, Number(req.query.limit))) : null;
      const deliveries = await store.getDeliveries(req.params.id, { afterSeq, limit });
      return res.json({
        matchId: req.params.id,
        afterSeq,
        latestSeq: match.lastSeq || 0,
        count: deliveries.length,
        deliveries,
      });
    } catch (err) {
      return next(err);
    }
  });

  // Admin-only routes
  router.post('/', requireRole('admin'), async (req, res, next) => {
    try {
      const parsed = createMatchSchema.parse(req.body);
      const slug = `${parsed.battingTeam}-${parsed.bowlingTeam}-${Date.now()}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      const match = await store.createMatch({
        slug,
        title: parsed.title,
        venue: parsed.venue,
        battingTeam: parsed.battingTeam,
        bowlingTeam: parsed.bowlingTeam,
        battingOrder: DEFAULT_BATTING_ORDER,
        bowlingOrder: DEFAULT_BOWLING_ORDER,
        maxOvers: parsed.maxOvers,
        target: parsed.target ?? null,
        status: 'live',
      });
      return res.status(201).json({ match });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:id/deliveries', requireRole('admin'), async (req, res, next) => {
    try {
      const parsed = deliverySchema.parse(req.body);
      const result = await matchService.recordDelivery(req.params.id, parsed);
      return res.status(201).json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:id/pause', requireRole('admin'), async (req, res, next) => {
    try {
      const updated = await store.updateMatch(req.params.id, { status: 'paused' });
      if (!updated) return res.status(404).json({ error: 'Match not found' });
      if (io) io.to(`match:${req.params.id}`).emit('match:status', { matchId: req.params.id, status: 'paused' });
      return res.json({ match: updated });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:id/resume', requireRole('admin'), async (req, res, next) => {
    try {
      const updated = await store.updateMatch(req.params.id, { status: 'live' });
      if (!updated) return res.status(404).json({ error: 'Match not found' });
      if (simulator) simulator.setMatch(req.params.id);
      if (io) io.to(`match:${req.params.id}`).emit('match:status', { matchId: req.params.id, status: 'live' });
      return res.json({ match: updated });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:id/reset', requireRole('admin'), async (req, res, next) => {
    try {
      const match = await store.findMatchById(req.params.id);
      if (!match) return res.status(404).json({ error: 'Match not found' });
      await store.clearMatchData(req.params.id);
      const snap = await matchService.getMatchSnapshot(req.params.id);
      if (io) {
        io.to(`match:${req.params.id}`).emit('match:reset', {
          matchId: req.params.id,
          match: snap.match,
          scoreboard: snap.scoreboard,
        });
      }
      return res.json(snap);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
