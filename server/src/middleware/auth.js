import jwt from 'jsonwebtoken';
import config from '../config.js';
import { AppError } from '../helpers/errors.js';

/**
 * JWT authentication middleware (FR-2, FR-17).
 * The userId is ALWAYS taken from the token, never from the request body —
 * SDS Section 3.1 (REST API).
 */
export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new AppError(401, 'Authentication required.'));
  }

  try {
    const payload = jwt.verify(token, config.jwtSecret);
    if (!payload?.userId) return next(new AppError(401, 'Authentication required.'));
    req.user = {
      userId: String(payload.userId),
      email: payload.email || '',
      name: payload.name || '',
    };
    return next();
  } catch {
    return next(new AppError(401, 'Session expired. Please log in again.'));
  }
}

export function signToken(user) {
  return jwt.sign(
    { userId: String(user._id || user.userId), email: user.email, name: user.name },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}
