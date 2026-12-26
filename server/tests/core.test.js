import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createStore } from '../src/db/store.js';
import { seedInitialData } from '../src/utils/seed.js';
import { calculateScoreboard, computeBucket, formatOvers } from '../src/modules/matches/scoreboard.js';
import {
  calculatePredictionPoints,
  createPredictionService,
} from '../src/modules/predictions/prediction.service.js';
import { createMatchService } from '../src/modules/matches/match.service.js';
import { createApp } from '../src/app.js';

async function startTestServer() {
  const store = await createStore({ storeFile: ':memory:' });
  const match = await seedInitialData(store);
  const predictionService = createPredictionService(store, null);
  const matchService = createMatchService(store, null, predictionService);
  const app = createApp({ store, matchService, predictionService, simulator: null, io: null });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    baseUrl,
    store,
    match,
    matchService,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('Scoreboard: legal-ball overs, wides, no-balls, and run rate', () => {
  assert.equal(formatOvers(0), '0.0');
  assert.equal(formatOvers(5), '0.5');
  assert.equal(formatOvers(6), '1.0');
  assert.equal(formatOvers(13), '2.1');
  assert.equal(computeBucket(0), '0-5');
  assert.equal(computeBucket(5), '0-5');
  assert.equal(computeBucket(6), '6-10');
  assert.equal(computeBucket(10), '6-10');
  assert.equal(computeBucket(11), '11+');

  const deliveries = [
    { seq: 1, overNumber: 1, ballInOver: 1, isLegal: true, batter: 'A', bowler: 'B', runsBat: 4, runsExtra: 0, totalRuns: 4, extraType: 'none', isWicket: false, displayLabel: '4' },
    { seq: 2, overNumber: 1, ballInOver: 2, isLegal: false, batter: 'A', bowler: 'B', runsBat: 0, runsExtra: 1, totalRuns: 1, extraType: 'wide', isWicket: false, displayLabel: 'wd' },
    { seq: 3, overNumber: 1, ballInOver: 2, isLegal: false, batter: 'A', bowler: 'B', runsBat: 1, runsExtra: 1, totalRuns: 2, extraType: 'no-ball', isWicket: false, displayLabel: '1nb' },
    { seq: 4, overNumber: 1, ballInOver: 2, isLegal: true, batter: 'A', bowler: 'B', runsBat: 2, runsExtra: 0, totalRuns: 2, extraType: 'none', isWicket: false, displayLabel: '2' },
    { seq: 5, overNumber: 1, ballInOver: 3, isLegal: true, batter: 'A', bowler: 'B', runsBat: 0, runsExtra: 0, totalRuns: 0, extraType: 'none', isWicket: true, wicketType: 'bowled', displayLabel: 'W' },
  ];

  const sb = calculateScoreboard({ id: 'm1', maxOvers: 20 }, deliveries);
  assert.equal(sb.totalRuns, 9);
  assert.equal(sb.wickets, 1);
  assert.equal(sb.legalBalls, 3);
  assert.equal(sb.overs, '0.3');
  assert.equal(sb.runRate, 18); // 9 runs / 0.5 overs = 18.0
  assert.equal(sb.extras.wides, 1);
  assert.equal(sb.extras.noBalls, 1);
  assert.equal(sb.currentOverNumber, 1);
  assert.equal(sb.nextPredictionOver, 2);
});

test('Prediction scoring: exact = 10, adjacent = 3, miss = 0', () => {
  assert.deepEqual(calculatePredictionPoints('0-5', '0-5'), { points: 10, outcome: 'exact' });
  assert.deepEqual(calculatePredictionPoints('6-10', '6-10'), { points: 10, outcome: 'exact' });
  assert.deepEqual(calculatePredictionPoints('11+', '11+'), { points: 10, outcome: 'exact' });
  assert.deepEqual(calculatePredictionPoints('0-5', '6-10'), { points: 3, outcome: 'adjacent' });
  assert.deepEqual(calculatePredictionPoints('6-10', '11+'), { points: 3, outcome: 'adjacent' });
  assert.deepEqual(calculatePredictionPoints('0-5', '11+'), { points: 0, outcome: 'miss' });
  assert.deepEqual(calculatePredictionPoints('11+', '0-5'), { points: 0, outcome: 'miss' });
});

test('End-to-end API: auth, RBAC, replay, predictions, chat 429/422, grounded AI Q&A', async () => {
  const ctx = await startTestServer();
  const { baseUrl, match } = ctx;

  try {
    // 1. Register fan + login admin
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test Fan', email: 'testfan@example.com', password: 'Password123' }),
    });
    assert.equal(regRes.status, 201);
    const { token: fanToken, user: fanUser } = await regRes.json();
    assert.equal(fanUser.role, 'fan');

    const adminRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@krikbuzz.live', password: 'Admin@123' }),
    });
    assert.equal(adminRes.status, 200);
    const { token: adminToken } = await adminRes.json();

    // 2. RBAC: Fan cannot record delivery or pause match
    const fanPostBall = await fetch(`${baseUrl}/api/matches/${match.id}/deliveries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
      body: JSON.stringify({ runsBat: 4 }),
    });
    assert.equal(fanPostBall.status, 403);

    // 3. Submit prediction for over 1 BEFORE over 1 starts -> allowed
    const pred1 = await fetch(`${baseUrl}/api/predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
      body: JSON.stringify({ matchId: match.id, overNumber: 1, bucket: '6-10' }),
    });
    assert.equal(pred1.status, 201);

    // Duplicate prediction for same over -> 409
    const predDup = await fetch(`${baseUrl}/api/predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
      body: JSON.stringify({ matchId: match.id, overNumber: 1, bucket: '0-5' }),
    });
    assert.equal(predDup.status, 409);

    // 4. Bowl 6 legal balls of over 1 totaling 8 runs (bucket 6-10 -> exact 10 pts!)
    const ballRuns = [1, 4, 0, 1, 2, 0];
    for (const r of ballRuns) {
      const bRes = await fetch(`${baseUrl}/api/matches/${match.id}/deliveries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ runsBat: r, extraType: 'none', isWicket: false }),
      });
      assert.equal(bRes.status, 201);
    }

    // Check prediction was auto-scored with 10 points (exact match for 8 runs in 6-10)
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${fanToken}` },
    });
    const { user: updatedFan } = await meRes.json();
    assert.equal(updatedFan.points, 10);
    assert.equal(updatedFan.exactHits, 1);

    // Over 1 is now locked -> predicting over 1 fails with 409
    const lockedPred = await fetch(`${baseUrl}/api/predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
      body: JSON.stringify({ matchId: match.id, overNumber: 1, bucket: '6-10' }),
    });
    assert.equal(lockedPred.status, 409);

    // 5. Reliable replay endpoint returns strictly ordered balls after seq 2
    const replayRes = await fetch(`${baseUrl}/api/matches/${match.id}/deliveries?afterSeq=2`);
    const replayData = await replayRes.json();
    assert.equal(replayData.deliveries.length, 4);
    assert.deepEqual(
      replayData.deliveries.map((d) => d.seq),
      [3, 4, 5, 6]
    );

    // 6. Grounded Ask the Match Q&A
    const qaGood = await fetch(`${baseUrl}/api/ai/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matchId: match.id, question: 'What is the current run rate?' }),
    });
    const qaGoodData = await qaGood.json();
    assert.equal(qaGoodData.grounded, true);
    assert.equal(qaGoodData.refused, false);
    assert.match(qaGoodData.answer, /8/);

    const qaRefuse = await fetch(`${baseUrl}/api/ai/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matchId: match.id, question: 'What is the weather forecast tomorrow?' }),
    });
    const qaRefuseData = await qaRefuse.json();
    assert.equal(qaRefuseData.refused, true);

    // 7. Chat moderation returns HTTP 422 for abusive text
    const badChat = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
      body: JSON.stringify({ matchId: match.id, text: 'You are a fucking idiot' }),
    });
    assert.equal(badChat.status, 422);

    // 8. Chat rate limit: 5 messages per 10 seconds -> 6th message gets HTTP 429
    // Note: the blocked 422 message counted as #1 in the sliding window, so 4 more succeed and next gets 429
    for (let i = 0; i < 4; i++) {
      const okChat = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
        body: JSON.stringify({ matchId: match.id, text: `Great shot number ${i + 1}!` }),
      });
      assert.equal(okChat.status, 201);
    }
    const rateLimited = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
      body: JSON.stringify({ matchId: match.id, text: 'Too fast message!' }),
    });
    assert.equal(rateLimited.status, 429);
  } finally {
    await ctx.close();
  }
});
