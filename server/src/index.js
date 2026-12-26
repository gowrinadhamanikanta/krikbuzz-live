import http from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { env } from './config/env.js';
import { createStore } from './db/store.js';
import { seedInitialData } from './utils/seed.js';
import { createPredictionService } from './modules/predictions/prediction.service.js';
import { createMatchService } from './modules/matches/match.service.js';
import { createBallSimulator } from './modules/simulator/ballSimulator.js';
import { attachSocketHub } from './modules/realtime/socketHub.js';
import { createApp } from './app.js';

async function bootstrap() {
  const store = await createStore({
    mongodbUri: env.mongodbUri,
    storeFile: env.storeFile,
  });

  const defaultMatch = await seedInitialData(store);

  const server = http.createServer();
  const io = new SocketIOServer(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
  });

  await attachSocketHub(io, store, { redisUrl: env.redisUrl });

  const predictionService = createPredictionService(store, io);
  const matchService = createMatchService(store, io, predictionService);
  const simulator = createBallSimulator({
    store,
    matchService,
    io,
    intervalMs: env.simulatorIntervalMs,
  });

  const app = createApp({ store, matchService, predictionService, simulator, io });
  server.on('request', app);

  if (env.simulatorEnabled && defaultMatch) {
    simulator.start(defaultMatch.id);
  }

  server.listen(env.port, () => {
    console.log(`[Krikbuzz Live] API + WebSocket Hub running on http://localhost:${env.port}`);
    console.log(`[Krikbuzz Live] Active demo match: ${defaultMatch.title} (${defaultMatch.id})`);
    console.log('[Krikbuzz Live] Demo credentials -> Admin: admin@krikbuzz.live / Admin@123 | Fan: rahul@krikbuzz.live / Fan@123');
  });

  const shutdown = () => {
    simulator.stop();
    if (typeof store.flushSync === 'function') store.flushSync();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[Fatal] Failed to start server:', err);
  process.exit(1);
});
