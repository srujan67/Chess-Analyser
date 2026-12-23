import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import app from './app.js';

let server;

async function startServer() {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

after(async () => {
  if (!server) return;
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

describe('application authentication boundaries', () => {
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
