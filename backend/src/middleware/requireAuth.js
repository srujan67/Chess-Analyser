import { getSessionCookieName, readCookie } from '../auth/sessionCookie.js';

export function createRequireAuth(
  authService,
  {
    cookieName = getSessionCookieName(),
  } = {},
) {
  return async (req, res, next) => {
    const token = readCookie(req, cookieName);
    if (!token) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication is required.',
      });
    }

    try {
      const user = await authService.getSession(token);
      if (!user) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'Authentication is required.',
        });
      }
      req.auth = { userId: user.id, user };
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
