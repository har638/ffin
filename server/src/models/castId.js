import mongoose from 'mongoose';
import config from '../config.js';

/**
 * Aggregation pipelines are NOT cast by Mongoose, so $match stages need a
 * real ObjectId when MongoDB is in use. In memory mode ids stay strings.
 * (Regular queries are cast automatically by Mongoose, so services only
 * need this helper inside `aggregate()` pipelines.)
 */
export function castId(id) {
  if (id === undefined || id === null || id === '') return null;
  if (config.mongoUri) {
    try {
      return new mongoose.Types.ObjectId(String(id));
    } catch {
      return String(id);
    }
  }
  return String(id);
}

export default castId;
