import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import argon2 from 'argon2';
import {
  AuthServiceError,
  createAuthService,
  hashSessionToken,
} from './authService.js';

class FakeDatabase {
  constructor() {
    this.users = [];
    this.sessions = new Map();
    this.nextId = 1;
  }

  async getConnection() {
    let snapshot;
    return {
      beginTransaction: async () => {
        snapshot = {
          users: structuredClone(this.users),
          sessions: structuredClone(this.sessions),
        };
      },
      execute: (sql, values) => this.execute(sql, values),
      commit: async () => {
        snapshot = null;
      },
      rollback: async () => {
        if (snapshot) {
          this.users = snapshot.users;
          this.sessions = snapshot.sessions;
        }
      },
      release: () => {},
    };
  }

  async execute(sql, values) {
    const query = sql.replace(/\s+/g, ' ').trim().toLowerCase();
    if (query.startsWith('insert into users')) {
      const [username, email, passwordHash] = values;
      if (this.users.some((user) => user.username === username || user.email === email)) {
        const error = new Error('Duplicate user.');
        error.code = 'ER_DUP_ENTRY';
        throw error;
      }
      const user = {
        id: this.nextId++,
        username,
        email,
        password_hash: passwordHash,
        created_at: new Date(),
      };
      this.users.push(user);
      return [{ insertId: user.id }, []];
    }

    if (query.startsWith('select id, username, email, created_at from users where id')) {
      const user = this.users.find((item) => String(item.id) === String(values[0]));
      return [user ? [{ ...user }] : [], []];
    }

    if (query.startsWith('insert into user_sessions')) {
      const [tokenHash, userId, createdAt, expiresAt, lastActivityAt] = values;
      this.sessions.set(tokenHash, {
        user_id: String(userId),
        created_at: createdAt,
        expires_at: expiresAt,
        last_activity_at: lastActivityAt,
      });
      return [{ affectedRows: 1 }, []];
    }

    if (query.startsWith('delete from user_sessions')) {
      return [{ affectedRows: Number(this.sessions.delete(values[0])) }, []];
    }

    if (query.startsWith('select id, username, email, password_hash, created_at from users')) {
      const [username, email] = values;
      const user = this.users.find(
        (item) => item.username === username || item.email === email,
      );
      return [user ? [{ ...user }] : [], []];
    }

    if (query.includes('from user_sessions') && query.includes('inner join users')) {
      const [tokenHash, currentTime] = values;
      const session = this.sessions.get(tokenHash);
      const user = session && session.expires_at > currentTime
        ? this.users.find((item) => String(item.id) === session.user_id)
        : null;
      return [
        user
          ? [{
              id: user.id,
              username: user.username,
              email: user.email,
              created_at: user.created_at,
            }]
          : [],
        [],
      ];
    }

    if (query.startsWith('update user_sessions')) {
      const [lastActivityAt, tokenHash, currentTime] = values;
      const session = this.sessions.get(tokenHash);
      if (session && session.expires_at > currentTime) {
        session.last_activity_at = lastActivityAt;
      }
      return [{ affectedRows: session ? 1 : 0 }, []];
    }

    throw new Error(`Unhandled fake SQL query: ${query}`);
  }
}

function createTestService() {
  let currentTime = new Date('2026-01-01T00:00:00.000Z');
  const database = new FakeDatabase();
  const service = createAuthService({
    database,
    passwordHasher: argon2,
    now: () => new Date(currentTime),
    sessionTtlDays: 1,
  });
  return {
    database,
    service,
    advanceTime(milliseconds) {
      currentTime = new Date(currentTime.getTime() + milliseconds);
    },
  };
}

describe('authentication service', () => {
  it('registers a user with an Argon2id hash and a hashed session token', async () => {
    const { database, service } = createTestService();
    const result = await service.register({
      username: 'KnightRider',
      email: 'KNIGHT@example.com',
      password: 'a-secure-password',
    });

    const storedUser = database.users[0];
    assert.equal(result.user.username, 'knightrider');
    assert.equal(result.user.email, 'knight@example.com');
    assert.match(storedUser.password_hash, /^\$argon2id\$/);
    assert.notEqual(storedUser.password_hash, 'a-secure-password');
    assert.equal(await argon2.verify(storedUser.password_hash, 'a-secure-password'), true);
    assert.equal(database.sessions.has(hashSessionToken(result.token)), true);
    assert.equal(database.sessions.has(result.token), false);
    assert.equal(database.sessions.size, 1);
  });

  it('rejects duplicate usernames and emails without creating accounts', async () => {
    const { database, service } = createTestService();
    await service.register({
      username: 'player_one',
      email: 'one@example.com',
      password: 'a-secure-password',
    });

    await assert.rejects(
      service.register({
        username: 'PLAYER_ONE',
        email: 'different@example.com',
        password: 'a-secure-password',
      }),
      (error) => error instanceof AuthServiceError && error.statusCode === 409,
    );
    await assert.rejects(
      service.register({
        username: 'player_two',
        email: 'ONE@example.com',
        password: 'a-secure-password',
      }),
      (error) => error instanceof AuthServiceError && error.statusCode === 409,
    );
    assert.equal(database.users.length, 1);
  });

  it('uses a generic failure for unknown usernames and incorrect passwords', async () => {
    const { service } = createTestService();
    await service.register({
      username: 'player_one',
      email: 'one@example.com',
      password: 'a-secure-password',
    });

    for (const credentials of [
      { identifier: 'missing_user', password: 'a-secure-password' },
      { identifier: 'player_one', password: 'incorrect-password' },
    ]) {
      await assert.rejects(
        service.login(credentials),
        (error) =>
          error instanceof AuthServiceError &&
          error.statusCode === 401 &&
          error.message === 'Invalid username/email or password.',
      );
    }
  });

  it('rotates sessions on login and returns the account for a valid session', async () => {
    const { database, service } = createTestService();
    const registered = await service.register({
      username: 'player_one',
      email: 'one@example.com',
      password: 'a-secure-password',
    });
    const loggedIn = await service.login(
      { identifier: 'ONE@example.com', password: 'a-secure-password' },
      registered.token,
    );

    assert.notEqual(loggedIn.token, registered.token);
    assert.equal(await service.getSession(registered.token), null);
    assert.deepEqual(await service.getSession(loggedIn.token), loggedIn.user);
    assert.equal(database.sessions.size, 1);
  });

  it('revokes sessions on logout and rejects expired sessions', async () => {
    const { database, service, advanceTime } = createTestService();
    const registered = await service.register({
      username: 'player_one',
      email: 'one@example.com',
      password: 'a-secure-password',
    });

    await service.logout(registered.token);
    assert.equal(await service.getSession(registered.token), null);

    const secondSession = await service.login({
      identifier: 'player_one',
      password: 'a-secure-password',
    });
    advanceTime(24 * 60 * 60 * 1000);
    assert.equal(await service.getSession(secondSession.token), null);
    assert.equal(database.sessions.size, 1);
  });

  it('rejects weak registration passwords before accessing the database', async () => {
    const { database, service } = createTestService();
    await assert.rejects(
      service.register({
        username: 'player_one',
        email: 'one@example.com',
        password: 'short',
      }),
      (error) => error instanceof AuthServiceError && error.statusCode === 400,
    );
    assert.equal(database.users.length, 0);
  });
});
