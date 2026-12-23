import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import app from './app.js';
import { clientIpRateLimitKey } from './middleware/clientIpRateLimitKey.js';

const servers = [];

async function startServer(serverApp = app) {
  const server = serverApp.listen(0, '127.0.0.1');
  servers.push(server);
  await new Promise((resolve) => server.once('listening', resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

after(async () => {
  await Promise.all(
    servers.map(
      (server) =>
        new Promise((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        }),
    ),
  );
});

describe('application authentication boundaries', () => {
  it('trusts only Render single ingress proxy hop', () => {
    assert.equal(app.get('trust proxy'), 1);
  });

  it('resolves client IP from X-Forwarded-For, not the unsupported Forwarded header', async () => {
    const proxyTestApp = express();
    proxyTestApp.set('trust proxy', app.get('trust proxy'));
    proxyTestApp.use(
      rateLimit({
        windowMs: 60_000,
        limit: 10,
        keyGenerator: clientIpRateLimitKey,
      }),
    );
    proxyTestApp.get('/ip', (req, res) => {
      res.json({ ip: req.ip, rateLimitKey: clientIpRateLimitKey(req) });
    });
    const baseUrl = await startServer(proxyTestApp);
    const response = await fetch(`${baseUrl}/ip`, {
      headers: {
        'X-Forwarded-For': '203.0.113.24',
        Forwarded: 'for=198.51.100.92',
      },
    });

    assert.deepEqual(await response.json(), {
      ip: '203.0.113.24',
      rateLimitKey: '203.0.113.24',
    });
  });

  it('keeps the health endpoint public and requires a session for stateless analysis', async () => {
    const baseUrl = await startServer();
    const healthResponse = await fetch(`${baseUrl}/api/health`);
    const analysisResponse = await fetch(`${baseUrl}/api/analysis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      }),
    });

    assert.equal(healthResponse.status, 200);
    assert.equal((await healthResponse.json()).status, 'ok');
    assert.equal(analysisResponse.status, 401);
    assert.equal((await analysisResponse.json()).error, 'Unauthorized');
  });
});
