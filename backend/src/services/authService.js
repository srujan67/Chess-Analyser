import argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import pool from '../config/db.js';

const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,32}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SESSION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const DEFAULT_SESSION_TTL_DAYS = 7;

export class AuthServiceError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = 'AuthServiceError';
    this.statusCode = statusCode;
  }
}

export function hashSessionToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function readSessionTtlDays(value = process.env.SESSION_TTL_DAYS) {
  if (value === undefined || value === '') return DEFAULT_SESSION_TTL_DAYS;
  const days = Number(value);
  if (!Number.isInteger(days) || days < 1 || days > 90) {
    throw new Error('SESSION_TTL_DAYS must be an integer from 1 to 90.');
  }
  return days;
}

function validateRegistration({ username, email, password }) {
  if (typeof username !== 'string' || !USERNAME_PATTERN.test(username.trim())) {
    throw new AuthServiceError(
      'Username must be 3-32 letters, numbers, or underscores.',
      400,
    );
  }

  if (
    typeof email !== 'string' ||
    email.trim().length > 254 ||
    !EMAIL_PATTERN.test(email.trim())
  ) {
    throw new AuthServiceError('Enter a valid email address.', 400);
  }

  if (
    typeof password !== 'string' ||
    [...password].length < 12 ||
    [...password].length > 128
  ) {
    throw new AuthServiceError(
      'Password must be between 12 and 128 characters.',
      400,
    );
  }

  return {
    username: username.trim().toLowerCase(),
    email: email.trim().toLowerCase(),
    password,
  };
}

function createSessionCredentials(sessionTtlDays, now) {
  const token = randomBytes(32).toString('base64url');
  const createdAt = now();
  const expiresAt = new Date(
    createdAt.getTime() + sessionTtlDays * 24 * 60 * 60 * 1000,
  );

  return {
    token,
    tokenHash: hashSessionToken(token),
    createdAt,
    expiresAt,
  };
}

async function beginTransaction(database) {
  const connection = await database.getConnection();
  try {
    await connection.beginTransaction();
    return connection;
  } catch (error) {
    connection.release();
    throw error;
  }
}

async function rollbackPreservingError(connection, error) {
  try {
    await connection.rollback();
  } catch (rollbackError) {
    error.rollbackError = rollbackError;
  }
}

export function createAuthService({
  database = pool,
  passwordHasher = argon2,
  now = () => new Date(),
  sessionTtlDays = readSessionTtlDays(),
} = {}) {
  async function createSession(userId, previousToken) {
    const credentials = createSessionCredentials(sessionTtlDays, now);
    const connection = await beginTransaction(database);
    try {
      if (previousToken && SESSION_TOKEN_PATTERN.test(previousToken)) {
        await connection.execute(
          'DELETE FROM user_sessions WHERE token_hash = ?',
          [hashSessionToken(previousToken)],
        );
      }
      await connection.execute(
        `INSERT INTO user_sessions
          (token_hash, user_id, created_at, expires_at, last_activity_at)
         VALUES (?, ?, ?, ?, ?)`,
        [
          credentials.tokenHash,
          String(userId),
          credentials.createdAt,
          credentials.expiresAt,
          credentials.createdAt,
        ],
      );
      await connection.commit();
      return credentials;
    } catch (error) {
      await rollbackPreservingError(connection, error);
      throw error;
    } finally {
      connection.release();
    }
  }

  return {
    async register({ username, email, password }, previousToken) {
      const credentials = validateRegistration({ username, email, password });
      const passwordHash = await passwordHasher.hash(credentials.password, {
        type: argon2.argon2id,
        memoryCost: 19_456,
        timeCost: 2,
        parallelism: 1,
      });
      const session = createSessionCredentials(sessionTtlDays, now);
      const connection = await beginTransaction(database);

      try {
        const [result] = await connection.execute(
          `INSERT INTO users (username, email, password_hash)
           VALUES (?, ?, ?)`,
          [credentials.username, credentials.email, passwordHash],
        );
        const [userRows] = await connection.execute(
          `SELECT id, username, email, created_at
           FROM users
           WHERE id = ?`,
          [result.insertId],
        );
        const storedUser = userRows[0];
        const user = {
          id: String(result.insertId),
          username: storedUser.username,
          email: storedUser.email,
          createdAt: storedUser.created_at,
        };
        if (previousToken && SESSION_TOKEN_PATTERN.test(previousToken)) {
          await connection.execute(
            'DELETE FROM user_sessions WHERE token_hash = ?',
            [hashSessionToken(previousToken)],
          );
        }
        await connection.execute(
          `INSERT INTO user_sessions
            (token_hash, user_id, created_at, expires_at, last_activity_at)
           VALUES (?, ?, ?, ?, ?)`,
          [
            session.tokenHash,
            user.id,
            session.createdAt,
            session.expiresAt,
            session.createdAt,
          ],
        );
        await connection.commit();
        return { user, token: session.token, expiresAt: session.expiresAt };
      } catch (error) {
        await rollbackPreservingError(connection, error);
        if (error.code === 'ER_DUP_ENTRY') {
          throw new AuthServiceError(
            'That username or email is already registered.',
            409,
          );
        }
        throw error;
      } finally {
        connection.release();
      }
    },

    async login({ identifier, password }, previousToken) {
      if (
        typeof identifier !== 'string' ||
        typeof password !== 'string' ||
        !identifier.trim() ||
        !password
      ) {
        throw new AuthServiceError(
          'Username/email and password are required.',
          400,
        );
      }

      const normalizedIdentifier = identifier.trim().toLowerCase();
      if (normalizedIdentifier.length > 254 || [...password].length > 128) {
        throw new AuthServiceError(
          'Invalid username/email or password.',
          401,
        );
      }

      const [rows] = await database.execute(
        `SELECT id, username, email, password_hash, created_at
         FROM users
         WHERE username = ? OR email = ?
         LIMIT 1`,
        [normalizedIdentifier, normalizedIdentifier],
      );
      const account = rows[0];
      if (!account || !(await passwordHasher.verify(account.password_hash, password))) {
        throw new AuthServiceError(
          'Invalid username/email or password.',
          401,
        );
      }

      const session = await createSession(account.id, previousToken);
      return {
        user: {
          id: String(account.id),
          username: account.username,
          email: account.email,
          createdAt: account.created_at,
        },
        token: session.token,
        expiresAt: session.expiresAt,
      };
    },

    async getSession(token) {
      if (typeof token !== 'string' || !SESSION_TOKEN_PATTERN.test(token)) {
        return null;
      }

      const tokenHash = hashSessionToken(token);
      const currentTime = now();
      const [rows] = await database.execute(
        `SELECT users.id, users.username, users.email, users.created_at
         FROM user_sessions
         INNER JOIN users ON users.id = user_sessions.user_id
         WHERE user_sessions.token_hash = ?
           AND user_sessions.expires_at > ?
         LIMIT 1`,
        [tokenHash, currentTime],
      );
      const user = rows[0];
      if (!user) return null;

      await database.execute(
        `UPDATE user_sessions
         SET last_activity_at = ?
         WHERE token_hash = ? AND expires_at > ?`,
        [currentTime, tokenHash, currentTime],
      );
      return {
        id: String(user.id),
        username: user.username,
        email: user.email,
        createdAt: user.created_at,
      };
    },

    async logout(token) {
      if (typeof token !== 'string' || !SESSION_TOKEN_PATTERN.test(token)) {
        return;
      }
      await database.execute(
        'DELETE FROM user_sessions WHERE token_hash = ?',
        [hashSessionToken(token)],
      );
    },
  };
}

