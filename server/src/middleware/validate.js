import { badRequest } from '../helpers/errors.js';

/**
 * Field-presence validation middleware (runs after auth in the pipeline:
 * rateLimiter -> authMiddleware -> validate -> errorHandler).
 *
 *   router.post('/x', requireAuth, requireFields(['name', 'amount']), handler)
 */
export function requireFields(fields) {
  return (req, _res, next) => {
    const body = req.body || {};
    const missing = fields.filter((f) => {
      const v = body[f];
      return v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
    });
    if (missing.length) {
      return next(badRequest(`Please fill in: ${missing.join(', ')}.`));
    }
    return next();
  };
}

export default requireFields;
