import mongoose from 'mongoose';
import config from '../config.js';
import logger from '../helpers/logger.js';
import { store, installFlushHooks } from './memoryStore.js';

/**
 * Initializes the data layer.
 * - MONGODB_URI set  -> real MongoDB via Mongoose (SDS assumption A4: replica set).
 * - otherwise        -> built-in in-memory store with JSON persistence.
 */
export async function initDb() {
  installFlushHooks();

  if (config.mongoUri) {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
    logger.info('connected to MongoDB');
    return { backend: 'mongoose' };
  }

  store.init();
  logger.info('using built-in in-memory store (no MONGODB_URI configured)');
  return { backend: 'memory' };
}

export { mongoose };
