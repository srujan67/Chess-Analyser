import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSession, loginAccount, logoutAccount, registerAccount } from './authApi';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('authApi', () => {
  it('requests the current session with same-origin cookie credentials', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: 'ok', user: null }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(getSession()).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/session', {
      credentials: 'same-origin',
    });
  });

  it('posts registration and login credentials without persisting tokens', async () => {
    const user = { id: '3', username: 'knight', email: 'knight@example.com' };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({ status: 'ok', user }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ status: 'ok', user }),
      });
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      registerAccount({
        username: 'knight',
        email: 'knight@example.com',
        password: 'a-secure-password',
      }),
    ).resolves.toEqual(user);
    await expect(
      loginAccount({ identifier: 'knight', password: 'a-secure-password' }),
    ).resolves.toEqual(user);

    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'knight',
        email: 'knight@example.com',
        password: 'a-secure-password',
      }),
      credentials: 'same-origin',
    });
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: 'knight',
        password: 'a-secure-password',
      }),
      credentials: 'same-origin',
    });
  });

  it('logs out through the server and surfaces authentication errors', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ status: 'ok' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ message: 'Invalid username/email or password.' }),
      });
    vi.stubGlobal('fetch', fetchMock);

    await expect(logoutAccount()).resolves.toBeUndefined();
    await expect(
      loginAccount({ identifier: 'knight', password: 'bad-password' }),
    ).rejects.toThrow('Invalid username/email or password.');
  });
});
