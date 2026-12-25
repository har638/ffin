import mongoose from 'mongoose';
import { backend } from '../models/index.js';

/**
 * Runs `fn(session)` inside a MongoDB multi-document transaction when a real
 * MongoDB is connected (SDS decision D5 / NFR-R3: accepting a request must
 * complete fully or not at all).
 *
 * Falls back to direct execution when the server does not support
 * transactions (standalone mongod) or when the in-memory backend is used —
 * in that case services apply their own compensation for multi-record writes.
 */
export async function withTransaction(fn) {
  if (backend !== 'mongoose') {
    return fn(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (err) {
    const code = err?.code;
    const unsupported =
      code === 20 ||
      code === 251 ||
      /Transaction numbers are only allowed|replica set|Transaction is not/i.test(
        err?.message || ''
      );
    if (unsupported) {
      loggerFallback();
      return fn(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

let warned = false;
function loggerFallback() {
  if (warned) return;
  warned = true;
  console.warn(
    '[withTransaction] MongoDB transactions unavailable (standalone server?) — running without session'
  );
}
