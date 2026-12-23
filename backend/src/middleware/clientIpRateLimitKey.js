import { ipKeyGenerator } from 'express-rate-limit';

export function clientIpRateLimitKey(req) {
  if (typeof req.ip !== 'string' || req.ip.length === 0) {
    throw new Error('Express did not resolve a client IP for rate limiting.');
  }

  return ipKeyGenerator(req.ip);
}
