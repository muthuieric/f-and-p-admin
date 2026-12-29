import * as Sentry from '@sentry/node';
import { onErrorLogged, redactText } from './logger.js';

/**
 * Sends every logged error to Sentry. Default integrations are off because they
 * attach requests, which hold names, phone numbers and tokens.
 */
export function startErrorAlerts(config) {
  if (!config.SENTRY_DSN) return;
  Sentry.init({ dsn: config.SENTRY_DSN, environment: config.NODE_ENV, defaultIntegrations: false, sendDefaultPii: false });
  onErrorLogged((message, { error, correlationId }) => {
    const report = new Error(redactText(error?.message ?? message));
    report.name = error?.name ?? 'Error';
    if (error?.stack) report.stack = redactText(error.stack);
    Sentry.captureException(report, { tags: { log: message, ...(correlationId && { correlationId }) } });
  });
}
export const flushErrorAlerts = () => Sentry.flush(2000);
