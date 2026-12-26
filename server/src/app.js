import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createMatchRouter } from './modules/matches/match.routes.js';
import { createPredictionRouter } from './modules/predictions/prediction.routes.js';
import { createChatRouter } from './modules/chat/chat.routes.js';
import { createAiRouter } from './modules/ai/ai.routes.js';

export function createApp({ store, matchService, predictionService, simulator, io }) {
  const app = express();

  const allowedOrigins = env.clientOrigin
    .split(',')
    .map((s) => s.trim().replace(/^["']|["']$/g, '').replace(/\/+$/, ''))
    .filter(Boolean);
    allowedOrigins.push('https://krikbuzz-live-1-21qz.onrender.com/');
    console.log("Allowed origins:",allowedOrigins);

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          return cb(null, true);
        }
        // Allow localhost dev ports smoothly
        if (/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
          return cb(null, true);
        }
        return cb(null, false);
      },
      credentials: true,
    })
  );
  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(express.json({ limit: '256kb' }));

  const authMw = createAuthMiddleware(store);
  app.use(authMw.attachUser);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'krikbuzz-live-api',
      dbMode: store.mode,
      aiProvider: env.geminiApiKey ? 'gemini' : env.groqApiKey ? 'groq' : 'local-grounded',
      simulator: simulator?.status() || null,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', createAuthRouter(store, authMw));
  app.use('/api/matches', createMatchRouter(store, matchService, simulator, io, authMw));
  app.use('/api/predictions', createPredictionRouter(store, predictionService, authMw));
  app.use('/api/chat', createChatRouter(store, io, authMw));
  app.use('/api/ai', createAiRouter(store));

  app.use((_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  app.use(errorHandler);
  return app;
}
