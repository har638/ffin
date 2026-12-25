import { mongoose } from '../db/index.js';
import config from '../config.js';
import { buildMongooseModels } from './mongooseModels.js';
import { createMemoryModel } from '../db/memoryStore.js';

/**
 * Backend switch: real Mongoose models when MongoDB is configured,
 * otherwise the in-memory models with the identical method surface.
 * Services never know which backend they are talking to.
 */

const isMongo = Boolean(config.mongoUri);

function buildMemoryModels() {
  const mk = (collection) => createMemoryModel(collection);
  return {
    backend: 'memory',
    User: mk('users'),
    ClientRequest: mk('clientrequests'),
    Client: mk('clients'),
    Project: mk('projects'),
    Transaction: mk('transactions'),
    Invoice: mk('invoices'),
    AiInsight: mk('aiinsights'),
  };
}

export const models = isMongo ? buildMongooseModels(mongoose) : buildMemoryModels();

export const backend = models.backend;
export const {
  User,
  ClientRequest,
  Client,
  Project,
  Transaction,
  Invoice,
  AiInsight,
} = models;

export { castId } from './castId.js';
