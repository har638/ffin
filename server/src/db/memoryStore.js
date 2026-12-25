import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import 'mingo/init/system';
import { Query, Aggregator } from 'mingo';
import config from '../config.js';
import logger from '../helpers/logger.js';

/**
 * In-memory Mongo-compatible store.
 *
 * FreelanceFin's SDS assumes MongoDB (Atlas). When no MONGODB_URI is
 * configured (local demo / offline development), this store provides the
 * same document semantics: ObjectId-like _ids, Mongo query operators and
 * aggregation pipelines (via mingo), with JSON-file persistence so data
 * survives restarts.
 */

/** Date fields per collection, used to revive JSON strings back to Date objects. */
export const DATE_FIELDS = {
  users: ['lockUntil', 'createdAt', 'updatedAt'],
  clientrequests: ['processedAt', 'createdAt', 'updatedAt'],
  clients: ['createdAt', 'updatedAt'],
  projects: ['completedAt', 'createdAt', 'updatedAt'],
  transactions: ['date', 'createdAt', 'updatedAt'],
  invoices: ['issueDate', 'paidAt', 'emailSentDate', 'createdAt', 'updatedAt'],
  aiinsights: ['createdAt', 'updatedAt'],
};

function reviveDates(collection, doc) {
  const fields = DATE_FIELDS[collection];
  if (!fields || !doc) return doc;
  for (const f of fields) {
    const v = doc[f];
    if (typeof v === 'string') {
      const d = new Date(v);
      if (!Number.isNaN(d.getTime())) doc[f] = d;
    }
  }
  return doc;
}

function matchFilter(doc, filter) {
  try {
    return new Query(filter || {}).test(doc);
  } catch (err) {
    logger.warn('memory: bad query filter', err.message);
    return false;
  }
}

/** Apply a Mongo-style update document. Supports $set and $inc (all we use). */
export function applyUpdate(doc, update = {}) {
  if (update.$set) Object.assign(doc, update.$set);
  if (update.$inc) {
    for (const [k, v] of Object.entries(update.$inc)) {
      doc[k] = (doc[k] || 0) + v;
    }
  }
  // bare-field updates are treated as $set (convenience)
  for (const [k, v] of Object.entries(update)) {
    if (!k.startsWith('$')) doc[k] = v;
  }
  doc.updatedAt = new Date();
  return doc;
}

function sortDocs(arr, spec) {
  const entries = Object.entries(spec || {});
  if (!entries.length) return arr;
  return [...arr].sort((a, b) => {
    for (const [key, dir] of entries) {
      let av = a[key];
      let bv = b[key];
      if (av instanceof Date) av = av.getTime();
      if (bv instanceof Date) bv = bv.getTime();
      const missingA = av === undefined || av === null;
      const missingB = bv === undefined || bv === null;
      if (missingA && missingB) continue;
      if (missingA) return 1;
      if (missingB) return -1;
      if (av < bv) return dir === -1 ? 1 : -1;
      if (av > bv) return dir === -1 ? -1 : 1;
    }
    return 0;
  });
}

function projectDoc(doc, select) {
  if (!select) return doc;
  const keys = Object.entries(select);
  const isInclusion = keys.some(([, v]) => v);
  const out = {};
  if (isInclusion) {
    for (const [k, v] of keys) if (v) out[k] = doc[k];
    out._id = doc._id;
  } else {
    Object.assign(out, doc);
    for (const [k, v] of keys) if (!v) delete out[k];
  }
  return out;
}

class MemoryQuery {
  constructor(exec) {
    this._exec = exec;
    this._ops = {};
  }
  sort(spec) { this._ops.sort = spec; return this; }
  limit(n) { this._ops.limit = n; return this; }
  skip(n) { this._ops.skip = n; return this; }
  select(spec) { this._ops.select = spec; return this; }
  then(onFulfilled, onRejected) {
    return Promise.resolve()
      .then(() => this._exec(this._ops))
      .then(onFulfilled, onRejected);
  }
  catch(onRejected) { return this.then(undefined, onRejected); }
}

export class MemoryStore {
  constructor(file) {
    this.file = file;
    this.cols = new Map();
    this.dirty = false;
    this.timer = null;
  }

  init() {
    try {
      const raw = fs.readFileSync(this.file, 'utf8');
      const parsed = JSON.parse(raw);
      for (const [name, docs] of Object.entries(parsed)) {
        const map = new Map();
        for (const d of docs) {
          reviveDates(name, d);
          map.set(d._id, d);
        }
        this.cols.set(name, map);
      }
      logger.info(`memory store loaded from ${this.file}`);
    } catch (err) {
      if (err.code !== 'ENOENT') {
        logger.warn('memory store: could not load data file:', err.message);
      }
    }
  }

  col(name) {
    if (!this.cols.has(name)) this.cols.set(name, new Map());
    return this.cols.get(name);
  }

  touch() {
    this.dirty = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 200);
  }

  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const out = {};
      for (const [name, map] of this.cols) out[name] = [...map.values()];
      const tmp = `${this.file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(out, null, 2));
      fs.renameSync(tmp, this.file);
    } catch (err) {
      logger.error('memory store: save failed:', err.message);
    }
  }
}

export const store = new MemoryStore(config.dataFile);

export function match(doc, filter) {
  return matchFilter(doc, filter);
}

export function runAggregation(collection, pipeline) {
  return new Aggregator(pipeline).run([...store.col(collection).values()]);
}

/**
 * Creates a model with the Mongoose method surface used by the services:
 * create, find (chained query), findOne, findById, countDocuments,
 * updateOne, findOneAndUpdate, deleteOne, deleteMany, aggregate, insertMany.
 */
export function createMemoryModel(collection) {
  const col = () => store.col(collection);

  const firstMatch = (filter) => {
    for (const doc of col().values()) if (matchFilter(doc, filter)) return doc;
    return null;
  };

  return {
    backend: 'memory',
    collection,

    async create(doc, _opts = {}) {
      const now = new Date();
      const record = { ...doc, _id: makeId(), createdAt: now, updatedAt: now };
      reviveDates(collection, record);
      col().set(record._id, record);
      store.touch();
      return record;
    },

    async insertMany(docs, _opts = {}) {
      const out = [];
      for (const doc of docs) out.push(await this.create(doc));
      return out;
    },

    find(filter = {}) {
      return new MemoryQuery((ops) => {
        let arr = [...col().values()].filter((d) => matchFilter(d, filter));
        arr = sortDocs(arr, ops.sort);
        if (ops.skip) arr = arr.slice(ops.skip);
        if (ops.limit) arr = arr.slice(0, ops.limit);
        return arr.map((d) => projectDoc(d, ops.select));
      });
    },

    async findOne(filter = {}) {
      const doc = firstMatch(filter);
      return doc || null;
    },

    async findById(id) {
      if (!id) return null;
      return col().get(String(id)) || null;
    },

    async countDocuments(filter = {}) {
      let n = 0;
      for (const doc of col().values()) if (matchFilter(doc, filter)) n += 1;
      return n;
    },

    async updateOne(filter, update, _opts = {}) {
      const doc = firstMatch(filter);
      if (!doc) return { matchedCount: 0, modifiedCount: 0 };
      applyUpdate(doc, update);
      store.touch();
      return { matchedCount: 1, modifiedCount: 1 };
    },

    async findOneAndUpdate(filter, update, opts = {}) {
      const doc = firstMatch(filter);
      if (!doc) return null;
      const before = { ...doc };
      applyUpdate(doc, update);
      store.touch();
      return opts.new === false ? before : doc;
    },

    async deleteOne(filter) {
      const doc = firstMatch(filter);
      if (!doc) return { deletedCount: 0 };
      col().delete(doc._id);
      store.touch();
      return { deletedCount: 1 };
    },

    async deleteMany(filter) {
      let n = 0;
      for (const doc of [...col().values()]) {
        if (matchFilter(doc, filter)) {
          col().delete(doc._id);
          n += 1;
        }
      }
      if (n) store.touch();
      return { deletedCount: n };
    },

    aggregate(pipeline) {
      return runAggregation(collection, pipeline);
    },
  };
}

function makeId() {
  // 24 hex chars — same shape as a MongoDB ObjectId
  return crypto.randomBytes(12).toString('hex');
}

/** Flush pending writes on shutdown so the JSON file stays consistent. */
export function installFlushHooks() {
  const flush = () => store.flush();
  process.on('exit', flush);
  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, () => {
      flush();
      process.exit(0);
    });
  }
}
