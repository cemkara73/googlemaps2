import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { createRateLimiter, rateLimit } from './rateLimit.ts';

function fakeClock(start = 1_000_000) {
  let t = start;
  return {
    now: () => t,
    advance: (ms: number) => {
      t += ms;
    },
  };
}

test('limiter allows requests up to max within the window', () => {
  const clock = fakeClock();
  const limiter = createRateLimiter({ windowMs: 60_000, max: 3, now: clock.now });

  assert.equal(limiter.check('1.1.1.1').allowed, true);
  assert.equal(limiter.check('1.1.1.1').allowed, true);
  assert.equal(limiter.check('1.1.1.1').allowed, true);
});

test('limiter blocks the request after max and reports seconds until reset', () => {
  const clock = fakeClock();
  const limiter = createRateLimiter({ windowMs: 60_000, max: 2, now: clock.now });

  limiter.check('1.1.1.1');
  clock.advance(15_000);
  limiter.check('1.1.1.1');
  const blocked = limiter.check('1.1.1.1');

  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSec, 45);
});

test('limiter counts each key separately', () => {
  const clock = fakeClock();
  const limiter = createRateLimiter({ windowMs: 60_000, max: 1, now: clock.now });

  assert.equal(limiter.check('1.1.1.1').allowed, true);
  assert.equal(limiter.check('2.2.2.2').allowed, true);
  assert.equal(limiter.check('1.1.1.1').allowed, false);
});

test('limiter allows requests again once the window has passed', () => {
  const clock = fakeClock();
  const limiter = createRateLimiter({ windowMs: 60_000, max: 1, now: clock.now });

  limiter.check('1.1.1.1');
  assert.equal(limiter.check('1.1.1.1').allowed, false);
  clock.advance(60_000);
  assert.equal(limiter.check('1.1.1.1').allowed, true);
});

test('limiter drops expired keys so memory does not grow without bound', () => {
  const clock = fakeClock();
  const limiter = createRateLimiter({ windowMs: 1_000, max: 1, now: clock.now });

  for (let i = 0; i < 50; i++) limiter.check(`10.0.0.${i}`);
  clock.advance(1_000);
  limiter.check('10.0.1.1');

  assert.equal(limiter.size(), 1);
});

async function startApp(app: express.Express) {
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const { port } = server.address() as AddressInfo;
  return { base: `http://127.0.0.1:${port}`, close: () => server.close() };
}

test('rateLimit middleware returns 429 with Retry-After and a Turkish error once the limit is hit', async () => {
  const app = express();
  const limiter = createRateLimiter({ windowMs: 60_000, max: 1 });
  app.post('/x', rateLimit([limiter]), (_req, res) => {
    res.json({ ok: true });
  });
  const { base, close } = await startApp(app);
  try {
    const first = await fetch(`${base}/x`, { method: 'POST' });
    assert.equal(first.status, 200);

    const second = await fetch(`${base}/x`, { method: 'POST' });
    assert.equal(second.status, 429);
    assert.equal(second.headers.get('retry-after'), '60');
    const body = (await second.json()) as { error: string };
    assert.match(body.error, /Çok fazla istek/);
  } finally {
    close();
  }
});

test('rateLimit middleware stops at the first limiter that blocks and does not count the request on later ones', async () => {
  const app = express();
  const perIp = createRateLimiter({ windowMs: 60_000, max: 1 });
  const global = createRateLimiter({ windowMs: 60_000, max: 100, keyOf: () => 'global' });
  app.post('/x', rateLimit([perIp, global]), (_req, res) => {
    res.json({ ok: true });
  });
  const { base, close } = await startApp(app);
  try {
    await fetch(`${base}/x`, { method: 'POST' });
    await fetch(`${base}/x`, { method: 'POST' });
    await fetch(`${base}/x`, { method: 'POST' });

    assert.equal(global.check('global').remaining, 98);
  } finally {
    close();
  }
});
