import { AppError } from '../helpers/errors.js';
import logger from '../helpers/logger.js';

/** 404 for unknown API routes. */
export function notFound(_req, res) {
  res.status(404).json({ message: 'Endpoint not found.' });
}

/**
 * Central error handler (runs last in the pipeline).
 * AppErrors carry their HTTP status and a plain-language message (NFR-U6);
 * anything else becomes a generic 500 so internals are never leaked.
 */
export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ message: err.message });
  }

  // Mongoose validation / cast errors -> 400 with a readable message
  if (err?.name === 'ValidationError') {
    const msg = Object.values(err.errors || {}).map((e) => e.message).join(' ');
    return res.status(400).json({ message: msg || 'Invalid data supplied.' });
  }
  if (err?.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid identifier supplied.' });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ message: 'That value is already taken.' });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Malformed request body.' });
  }

  logger.error(err);
  return res.status(500).json({ message: 'Something went wrong on our side. Please try again.' });
}
