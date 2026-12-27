import { test } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const BASE = 'http://127.0.0.1:3001';
const WS_URL = 'ws://127.0.0.1:3001/ws';

let fanToken = '';
let adminToken = '';

test('1. GET /api/health returns ok', async () => {
  const res = await fetch(`${BASE}/api/health`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.deepEqual(data, { status: 'ok' });
});

test('2. Auth signup, login & server-enforced roles', async () => {
  const email = `fan_${Date.now()}@test.com`;
  const signup = await fetch(`${BASE}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'pass123', name: 'Test Fan' }),
  });
  assert.equal(signup.status, 201);
  const sData = await signup.json();
  assert.equal(sData.user.role, 'fan');
  fanToken = sData.token;

  // Fan must be blocked from admin-only /simulate (403)
  const fanSim = await fetch(`${BASE}/api/matches/demo/simulate`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${fanToken}` },
  });
  assert.equal(fanSim.status, 403);

  // Admin login
  const adminLogin = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@krikbuzz.live', password: 'admin123' }),
  });
  assert.equal(adminLogin.status, 200);
  adminToken = (await adminLogin.json()).token;
});

test('3. 50 concurrent WS clients receive simulated ball within 1 second', async () => {
  const clients = [];
  const receivedPromises = [];

  for (let i = 0; i < 50; i++) {
    const ws = new WebSocket(`${WS_URL}?matchId=demo`);
    clients.push(ws);
    await new Promise((resolve) => ws.once('open', resolve));

    receivedPromises.push(
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Timeout > 1s')), 1000);
        ws.on('message', (raw) => {
          const msg = JSON.parse(raw);
          if (msg.type === 'ball') {
            clearTimeout(timer);
            resolve(msg.seq);
          }
        });
      })
    );
  }

  const start = Date.now();
  const simRes = await fetch(`${BASE}/api/matches/demo/simulate`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(simRes.status, 201);

  const seqs = await Promise.all(receivedPromises);
  const elapsed = Date.now() - start;
  assert.ok(elapsed < 1000, `Fan-out took ${elapsed}ms (> 1000ms)`);
  assert.equal(new Set(seqs).size, 1);

  clients.forEach((c) => c.close());
});

test('4. Reconnect replay delivers missed balls in exact ascending order', async () => {
  const res = await fetch(`${BASE}/api/matches/demo/balls?since=0`);
  const { balls } = await res.json();
  assert.ok(balls.length >= 2);

  const cutoffSeq = balls[balls.length - 3]?.seq || 0;
  const replayed = [];

  await new Promise((resolve) => {
    const ws = new WebSocket(`${WS_URL}?matchId=demo&since=${cutoffSeq}`);
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw);
      if (msg.type === 'ball') replayed.push(msg.seq);
    });
    setTimeout(() => {
      ws.close();
      resolve();
    }, 500);
  });

  assert.ok(replayed.length >= 2);
  for (let i = 1; i < replayed.length; i++) {
    assert.ok(replayed[i] > replayed[i - 1], 'Balls not strictly ordered');
  }
});

test('5. Predictions locking & no double predictions', async () => {
  const mRes = await fetch(`${BASE}/api/matches`);
  const { matches } = await mRes.json();
  const demo = matches.find((m) => m.id === 'demo');
  const currentOver = Math.floor(Number(demo.overs.split('.')[0])) + 1;
  const futureOver = currentOver + 2;

  // Locked past/current over -> 400
  const locked = await fetch(`${BASE}/api/matches/demo/predictions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ innings: demo.innings, over: currentOver, bucket: '6-10' }),
  });
  assert.equal(locked.status, 400);

  // Valid future over -> 201
  const valid = await fetch(`${BASE}/api/matches/demo/predictions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ innings: demo.innings, over: futureOver, bucket: '6-10' }),
  });
  assert.equal(valid.status, 201);

  // Duplicate prediction -> 409
  const dup = await fetch(`${BASE}/api/matches/demo/predictions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ innings: demo.innings, over: futureOver, bucket: '11+' }),
  });
  assert.equal(dup.status, 409);
});

test('6. Chat rate limit (5 msgs / 10s -> 429) & Grounded Ask AI', async () => {
  for (let i = 0; i < 5; i++) {
    const r = await fetch(`${BASE}/api/matches/demo/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
      body: JSON.stringify({ text: `Go India! #${i}` }),
    });
    assert.equal(r.status, 201);
  }
  const rateLimited = await fetch(`${BASE}/api/matches/demo/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ text: '6th message' }),
  });
  assert.equal(rateLimited.status, 429);

  const ask = await fetch(`${BASE}/api/matches/demo/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ question: 'Who is the top scorer?' }),
  });
  assert.equal(ask.status, 200);
  const { answer } = await ask.json();
  assert.ok(typeof answer === 'string' && answer.length > 0);
});
