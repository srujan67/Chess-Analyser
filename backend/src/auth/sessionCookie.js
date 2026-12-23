export function getSessionCookieName(isProduction = process.env.NODE_ENV === 'production') {
  return isProduction ? '__Host-chess_session' : 'chess_session';
}

export function readCookie(req, cookieName) {
  const cookieHeader = req.headers.cookie;
  if (typeof cookieHeader !== 'string') return null;

  for (const cookie of cookieHeader.split(';')) {
    const separatorIndex = cookie.indexOf('=');
    if (separatorIndex === -1) continue;

    const name = cookie.slice(0, separatorIndex).trim();
    if (name === cookieName) {
      const value = cookie.slice(separatorIndex + 1).trim();
      return /^[A-Za-z0-9_-]{43}$/.test(value) ? value : null;
    }
  }

  return null;
}

export function serializeSessionCookie({
  cookieName,
  token,
  expiresAt,
  isProduction = process.env.NODE_ENV === 'production',
}) {
  const maxAge = Math.max(
    0,
    Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000),
  );
  const secure = isProduction ? '; Secure' : '';
  return `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}; Expires=${new Date(expiresAt).toUTCString()}${secure}`;
}

export function serializeClearedSessionCookie({
  cookieName,
  isProduction = process.env.NODE_ENV === 'production',
}) {
  const secure = isProduction ? '; Secure' : '';
  return `${cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${secure}`;
}
