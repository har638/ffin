#!/usr/bin/env node
/**
 * Seeds demo data into the configured backend.
 *   npm run seed            (in-memory/JSON store)
 *   MONGODB_URI=... npm run seed   (MongoDB)
 */
import { initDb } from '../src/db/index.js';
import { seedDemoData, DEMO_EMAIL, DEMO_PASSWORD, DEMO_SLUG } from '../src/seed.js';

const db = await initDb();
console.log(`backend: ${db.backend}`);
const result = await seedDemoData();
console.log('Seeded demo data:');
console.log(`  login:    ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
console.log(`  requests: /request/${DEMO_SLUG}`);
console.log(`  clients=${result.counts.clients} projects=${result.counts.projects} invoices=${result.counts.invoices}`);
process.exit(0);
