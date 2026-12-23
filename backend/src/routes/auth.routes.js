import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { AuthServiceError, createAuthService } from '../services/authService.js';
import {
  getSessionCookieName,
  readCookie,
  serializeClearedSessionCookie,
  serializeSessionCookie,
} from '../auth/sessionCookie.js';
import { clientIpRateLimitKey } from '../middleware/clientIpRateLimitKey.js';

const LIMITER_WINDOW_MS = 15 * 60 * 1000;

export function parseAllowedOrigins(value = process.env.APP_ORIGINS || '') {
  const origins = value.split(',').map((origin) => origin.trim()).filter(Boolean);
  return new Set(
    origins.map((origin) => {
      let parsed;
      try {
        parsed = new URL(origin);
      } catch {
        throw new Error(`Invalid origin in APP_ORIGINS: ${origin}`);
      }
      if (
        !['http:', 'https:'].includes(parsed.protocol) ||
        parsed.pathname !== '/' ||
        parsed.search ||
        parsed.hash
      ) {
        throw new Error(`APP_ORIGINS entries must be origins only: ${origin}`);
      }
      return parsed.origin;
    }),
  );
}

function createLimiter({ windowMs, limit, message, keyGenerator }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: keyGenerator || clientIpRateLimitKey,
    handler: (_req, res) => {
      res.status(429).json({
        error: 'Too Many Requests',
        message,
      });
    },
  });
}

function sendAuthError(res, error, operation) {
  if (error instanceof AuthServiceError) {
    return res.status(error.statusCode).json({
      error: error.statusCode === 401 ? 'Unauthorized' : 'Error',
      message: error.message,
    });
  }

  console.error(
    `[Auth Route Error] ${operation} failed (code: ${error.code || 'unknown'}).`,
  );
  return res.status(500).json({
    error: 'Internal Server Error',
    message: 'The authentication request could not be completed.',
  });
}

export function createAuthRouter({
  authService = createAuthService(),
  allowedOrigins = parseAllowedOrigins(),
  isProduction = process.env.NODE_ENV === 'production',
} = {}) {
  const router = Router();
  const cookieName = getSessionCookieName(isProduction);

  const registerLimiter = createLimiter({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    message: 'Too many registration attempts. Try again later.',
  });
  const loginIpLimiter = createLimiter({
    windowMs: LIMITER_WINDOW_MS,
    limit: 20,
    message: 'Too many login attempts. Try again later.',
  });
  const loginAccountLimiter = createLimiter({
    windowMs: LIMITER_WINDOW_MS,
    limit: 10,
    keyGenerator: (req) =>
      `account:${String(req.body?.identifier || '').trim().toLowerCase().slice(0, 254)}`,
    message: 'Too many login attempts for this account. Try again later.',
  });

  router.use((req, res, next) => {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      return next();
    }

    const origin = req.get('origin');
    if (!origin || !allowedOrigins.has(origin)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'The request origin is not allowed.',
      });
    }
    return next();
  });

  router.post('/register', registerLimiter, async (req, res) => {
    try {
      const result = await authService.register(
        req.body || {},
        readCookie(req, cookieName),
      );
      res.setHeader(
        'Set-Cookie',
        serializeSessionCookie({
          cookieName,
          token: result.token,
          expiresAt: result.expiresAt,
          isProduction,
        }),
      );
      return res.status(201).json({ status: 'ok', user: result.user });
    } catch (error) {
      return sendAuthError(res, error, 'registration');
    }
  });

  router.post(
    '/login',
    loginIpLimiter,
    loginAccountLimiter,
    async (req, res) => {
      try {
        const result = await authService.login(
          req.body || {},
          readCookie(req, cookieName),
        );
        res.setHeader(
          'Set-Cookie',
          serializeSessionCookie({
            cookieName,
            token: result.token,
            expiresAt: result.expiresAt,
            isProduction,
          }),
        );
        return res.status(200).json({ status: 'ok', user: result.user });
      } catch (error) {
        return sendAuthError(res, error, 'login');
      }
    },
  );

  router.post('/logout', async (req, res) => {
    try {
      await authService.logout(readCookie(req, cookieName));
      res.setHeader(
        'Set-Cookie',
        serializeClearedSessionCookie({ cookieName, isProduction }),
      );
      return res.status(200).json({ status: 'ok' });
    } catch (error) {
      return sendAuthError(res, error, 'logout');
    }
  });

  router.get('/session', async (req, res) => {
    const token = readCookie(req, cookieName);
    try {
      const user = token ? await authService.getSession(token) : null;
      if (token && !user) {
        res.setHeader(
          'Set-Cookie',
          serializeClearedSessionCookie({ cookieName, isProduction }),
        );
      }
      return res.status(200).json({ status: 'ok', user });
    } catch (error) {
      return sendAuthError(res, error, 'session lookup');
    }
  });

  return router;
}

