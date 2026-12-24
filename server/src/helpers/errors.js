/** Application error with an HTTP status. Used by services, handled by errorHandler. */
export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.name = 'AppError';
  }
}

export const badRequest = (msg) => new AppError(400, msg);
export const unauthorized = (msg = 'Invalid email or password.') => new AppError(401, msg);
export const notFound = (msg = 'Not found.') => new AppError(404, msg);
export const conflict = (msg) => new AppError(409, msg);
export const tooMany = (msg) => new AppError(429, msg);
export const badGateway = (msg) => new AppError(502, msg);
