import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { clientIpRateLimitKey } from './clientIpRateLimitKey.js';

describe('client IP rate-limit key', () => {
  it('uses Express-resolved IP and ignores the unsupported Forwarded header', () => {
    assert.equal(
      clientIpRateLimitKey({
        ip: '203.0.113.24',
        headers: { forwarded: 'for=198.51.100.92' },
      }),
      '203.0.113.24',
    );
  });

  it('normalizes IPv6 clients by subnet to prevent address-rotation bypasses', () => {
    assert.equal(
      clientIpRateLimitKey({ ip: '2001:db8:abcd:1200::1' }),
      clientIpRateLimitKey({ ip: '2001:db8:abcd:12ff::2' }),
    );
  });

  it('fails explicitly when Express has no resolved client IP', () => {
    assert.throws(
      () => clientIpRateLimitKey({}),
      /did not resolve a client IP/,
    );
  });
});
