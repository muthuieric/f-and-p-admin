import 'dotenv/config';
import { createServer } from 'node:http';
import { createApp } from './src/app.js';
import { loadConfig } from './src/config.js';
import prisma from './src/db.js';
import { logger } from './src/lib/logger.js';
import { purgeIdempotencyKeys } from './src/middleware/idempotency.js';

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const { app, attachRealtime } = createApp({ prisma, config });
const server = createServer(app);
const io = attachRealtime(server);

server.listen(config.PORT, '0.0.0.0', () => logger.info('server started', { port: config.PORT, env: config.NODE_ENV, mpesa: config.MPESA_ENV }));

const purge = setInterval(() => {
  purgeIdempotencyKeys(prisma).catch((error) => logger.error('idempotency purge failed', { error }));
}, 3_600_000);

let stopping = false;
async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  logger.info('shutting down', { signal });
  clearInterval(purge);
  setTimeout(() => process.exit(1), 10_000).unref();
  await io.close(); // also closes the HTTP server
  await prisma.$disconnect();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
process.on('unhandledRejection', (error) => logger.error('unhandled rejection', { error }));
