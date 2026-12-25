import rateLimit from 'express-rate-limit';

const message = (seconds) =>
  `Too many requests. Please try again in ${Math.ceil(seconds / 60)} minute(s).`;

/** General API limiter (NFR-S6 baseline). */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: message(900) },
});

/** Stricter limiter for register/login (brute-force support for NFR-S5). */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: message(900) },
});

/** Public request form limiter — one source, short window (NFR-S6). */
export const publicRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: message(900) },
});
