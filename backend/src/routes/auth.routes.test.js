import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createAuthRouter } from './auth.routes.js';
import { createRequireAuth } from '../middleware/requireAuth.js';

const testToken = 'a'.repeat(43);
const testUser = {
  id: '7',
  username: 'knight',
  email: 'knight@example.com',
};
const servers = [];

async function startServer(app) {
  const server = app.listen(0, '127.0.0.1');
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

describe('authentication routes', () => {
  it('sets secure HttpOnly cookies and supports session lookup and logout', async () => {
    const calls = [];
    const authService = {
      register: async (credentials, previousToken) => {
        calls.push({ operation: 'register', credentials, previousToken });
        return {
          user: testUser,
          token: testToken,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        };
      },
      getSession: async (token) => (token === testToken ? testUser : null),
      logout: async (token) => calls.push({ operation: 'logout', token }),
      login: async () => {
        throw new Error('Unused in this test.');
      },
    };
    const app = express();
    app.use(express.json());
    app.use(
      '/api/auth',
      createAuthRouter({
        authService,
        allowedOrigins: new Set(['https://chess.example']),
        isProduction: true,
      }),
    );
    const baseUrl = await startServer(app);
    const registerResponse = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: {
        Origin: 'https://chess.example',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: 'knight',
        email: 'knight@example.com',
        password: 'a-secure-password',
      }),
    });

    assert.equal(registerResponse.status, 201);
    const setCookie = registerResponse.headers.get('set-cookie');
    assert.match(setCookie, /^__Host-chess_session=/);
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /Secure/);
    assert.match(setCookie, /SameSite=Lax/);
    assert.match(setCookie, /Path=\//);
    assert.equal(calls[0].previousToken, null);
    assert.deepEqual((await registerResponse.json()).user, testUser);

    const cookie = `__Host-chess_session=${testToken}`;
    const sessionResponse = await fetch(`${baseUrl}/api/auth/session`, {
      headers: { Cookie: cookie },
    });
    assert.deepEqual((await sessionResponse.json()).user, testUser);

    const logoutResponse = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Origin: 'https://chess.example', Cookie: cookie },
    });
    assert.equal(logoutResponse.status, 200);
    assert.equal(calls.at(-1).token, testToken);
    assert.match(logoutResponse.headers.get('set-cookie'), /Max-Age=0/);
  });

  it('rejects state-changing requests from unapproved or missing origins', async () => {
    let registerCalled = false;
    const app = express();
    app.use(express.json());
    app.use(
      '/api/auth',
      createAuthRouter({
        authService: {
          register: async () => {
            registerCalled = true;
          },
          login: async () => {},
          logout: async () => {},
          getSession: async () => null,
        },
        allowedOrigins: new Set(['https://chess.example']),
        isProduction: false,
      }),
    );
    const baseUrl = await startServer(app);

    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(response.status, 403);
    assert.equal(registerCalled, false);
  });

  it('rate-limits repeated attempts for the same login identifier', async () => {
    let loginCalls = 0;
    const app = express();
    app.use(express.json());
    app.use(
      '/api/auth',
      createAuthRouter({
        authService: {
          register: async () => {},
          login: async () => {
            loginCalls += 1;
            return {
              user: testUser,
              token: testToken,
              expiresAt: new Date(Date.now() + 60 * 60 * 1000),
            };
          },
          logout: async () => {},
          getSession: async () => testUser,
        },
        allowedOrigins: new Set(['https://chess.example']),
        isProduction: false,
      }),
    );
    const baseUrl = await startServer(app);
    let lastResponse;

    for (let attempt = 0; attempt < 11; attempt += 1) {
      lastResponse = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          Origin: 'https://chess.example',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ identifier: 'knight', password: 'not-used' }),
      });
    }

    assert.equal(lastResponse.status, 429);
    assert.equal(loginCalls, 10);
  });

  it('attaches the server-verified user and rejects missing sessions', async () => {
    const authService = {
      getSession: async (token) => (token === testToken ? testUser : null),
    };
    const app = express();
    app.get('/private', createRequireAuth(authService, { cookieName: 'test_session' }), (req, res) => {
      res.json({ userId: req.auth.userId });
    });
    const baseUrl = await startServer(app);

    const denied = await fetch(`${baseUrl}/private`);
    assert.equal(denied.status, 401);
    const allowed = await fetch(`${baseUrl}/private`, {
      headers: { Cookie: `test_session=${testToken}` },
    });
    assert.deepEqual(await allowed.json(), { userId: '7' });
  });
});
