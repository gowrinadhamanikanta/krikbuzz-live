import { Router } from 'express';
import { z } from 'zod';
import { moderateChatMessage } from '../ai/ai.service.js';
import { createUserRateLimiter } from '../../middleware/rateLimiter.js';

const chatSchema = z.object({
  matchId: z.string().trim().min(1),
  text: z.string().trim().min(1, 'Message cannot be empty').max(280),
});

export function createChatRouter(store, io, { requireAuth }) {
  const router = Router();
  const chatRateLimit = createUserRateLimiter({ maxRequests: 5, windowMs: 10_000 });

  router.get('/:matchId', async (req, res, next) => {
    try {
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
      const messages = await store.getChatMessages(req.params.matchId, limit);
      return res.json({ messages });
    } catch (err) {
      return next(err);
    }
  });

  // Order matters: auth -> rate limit (5 msgs / 10s -> 429) -> AI moderation (422) -> persist & emit
  router.post('/', requireAuth, chatRateLimit, async (req, res, next) => {
    try {
      const parsed = chatSchema.parse(req.body);
      const match = await store.findMatchById(parsed.matchId);
      if (!match) return res.status(404).json({ error: 'Match not found' });

      const moderation = await moderateChatMessage(parsed.text);
      if (!moderation.allowed) {
        return res.status(422).json({
          error: 'Message blocked by AI moderation',
          reason: moderation.reason,
          moderatedBy: moderation.source,
        });
      }

      const message = await store.createChatMessage({
        matchId: parsed.matchId,
        userId: req.user.id,
        userName: req.user.name,
        userRole: req.user.role,
        text: parsed.text,
        moderationSource: moderation.source,
      });

      if (io) {
        io.to(`match:${parsed.matchId}`).emit('chat:message', { message });
      }
      return res.status(201).json({ message });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
