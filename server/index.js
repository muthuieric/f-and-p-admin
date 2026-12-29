import 'dotenv/config';
import { createServer } from 'node:http';
import { createApp } from './src/app.js';
import { loadConfig } from './src/config.js';
import prisma from './src/db.js';
import { startJobs } from './src/jobs.js';
import { flushErrorAlerts, startErrorAlerts } from './src/lib/alerts.js';
import { logger } from './src/lib/logger.js';

let config;
try {
  config = loadConfig();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

startErrorAlerts(config);
const { app, payments, attachRealtime } = createApp({ prisma, config });
const server = createServer(app);
const io = attachRealtime(server);

server.listen(config.PORT, '0.0.0.0', () => logger.info('server started', { port: config.PORT, env: config.NODE_ENV, mpesa: config.MPESA_ENV }));

const stopJobs = startJobs({ prisma, config, payments });

let stopping = false;
async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  logger.info('shutting down', { signal });
  stopJobs();
  setTimeout(() => process.exit(1), 10_000).unref();
  await io.close(); // also closes the HTTP server
  await prisma.$disconnect();
  await flushErrorAlerts();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
process.on('uncaughtException', async (error) => {
  logger.error('uncaught exception', { error });
  await flushErrorAlerts();
  process.exit(1); // the state is unknown now, so let the host restart the API
});
process.on('unhandledRejection', (error) => logger.error('unhandled rejection', { error }));
