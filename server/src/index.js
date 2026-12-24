import { app } from './app.js';
import { initDb } from './db/index.js';
import config from './config.js';
import logger from './helpers/logger.js';
import { backend } from './models/index.js';

async function main() {
  const db = await initDb();
  logger.info(`data backend: ${db.backend}`);

  if (config.seedIfEmpty && db.backend === 'memory') {
    const { seedIfEmpty } = await import('./seed.js');
    await seedIfEmpty();
  }

  app.listen(config.port, '0.0.0.0', () => {
    logger.info(`FreelanceFin API listening on http://0.0.0.0:${config.port}`);
    logger.info(`backend=${backend}  client=${config.clientUrl}`);
  });
}

main().catch((err) => {
  logger.error('failed to start:', err);
  process.exit(1);
});
