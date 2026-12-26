import { calculateScoreboard } from '../matches/scoreboard.js';

/**
 * Sets up Socket.IO hub with:
 * - Room subscription per match (`match:<id>`)
 * - Reliable reconnect replay using `lastSeq`
 * - Optional Redis Pub/Sub adapter hook for multi-instance scaling
 */
export async function attachSocketHub(io, store, { redisUrl = '' } = {}) {
  if (redisUrl) {
    try {
      // Optional scaling step: install `redis` and `@socket.io/redis-adapter` in production
      const [{ createAdapter }, { createClient }] = await Promise.all([
        import('@socket.io/redis-adapter'),
        import('redis'),
      ]);
      const pubClient = createClient({ url: redisUrl });
      const subClient = pubClient.duplicate();
      await Promise.all([pubClient.connect(), subClient.connect()]);
      io.adapter(createAdapter(pubClient, subClient));
      console.log('[Socket.IO] Redis Pub/Sub adapter enabled for horizontal scaling');
    } catch (err) {
      console.warn(
        `[Socket.IO] Redis adapter not attached (${err.message}). Continuing with single-node adapter.`
      );
    }
  }

  io.on('connection', (socket) => {
    socket.on('match:subscribe', async (payload = {}) => {
      try {
        const matchId = String(payload.matchId || '').trim();
        const lastSeq = Number.isFinite(Number(payload.lastSeq)) ? Math.max(0, Number(payload.lastSeq)) : 0;
        if (!matchId) return;

        // Leave previous match rooms
        for (const room of socket.rooms) {
          if (room.startsWith('match:') && room !== `match:${matchId}`) {
            socket.leave(room);
          }
        }
        socket.join(`match:${matchId}`);

        const match = await store.findMatchById(matchId);
        if (!match) {
          socket.emit('match:error', { error: 'Match not found', matchId });
          return;
        }

        const allDeliveries = await store.getDeliveries(matchId);
        const missedDeliveries =
          lastSeq > 0
            ? allDeliveries.filter((d) => d.seq > lastSeq).sort((a, b) => a.seq - b.seq)
            : allDeliveries.slice(-40);

        const scoreboard = calculateScoreboard(match, allDeliveries);

        socket.emit('match:replay', {
          matchId,
          requestedLastSeq: lastSeq,
          latestSeq: scoreboard.lastSeq,
          isReconnectReplay: lastSeq > 0,
          replayedCount: lastSeq > 0 ? missedDeliveries.length : 0,
          balls: missedDeliveries,
          scoreboard,
          match,
        });
      } catch (err) {
        socket.emit('match:error', { error: err.message || 'Failed to subscribe' });
      }
    });

    socket.on('match:unsubscribe', (payload = {}) => {
      const matchId = String(payload.matchId || '').trim();
      if (matchId) socket.leave(`match:${matchId}`);
    });
  });
}
