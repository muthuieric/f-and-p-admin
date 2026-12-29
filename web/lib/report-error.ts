import { redact } from "./redact";

const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;
let sentry: Promise<typeof import("@sentry/browser") | null> | null = null;

/** Error alerts. Nothing is downloaded or sent until NEXT_PUBLIC_SENTRY_DSN is set. */
export function startErrorAlerts() {
  if (!DSN || sentry) return;
  sentry = import("@sentry/browser")
    .then((s) => {
      s.init({
        dsn: DSN,
        environment: process.env.NODE_ENV,
        dataCollection: { userInfo: false },
        // Breadcrumbs would hold searched names and phone numbers
        beforeBreadcrumb: () => null,
        beforeSend: (event) => {
          delete event.user;
          if (event.request) event.request = { url: event.request.url?.split("?")[0] };
          if (event.message) event.message = redact(event.message);
          for (const e of event.exception?.values ?? []) if (e.value) e.value = redact(e.value);
          return event;
        },
      });
      return s;
    })
    .catch(() => null);
}

export const reportError = (error: unknown) => {
  startErrorAlerts();
  void sentry?.then((s) => s?.captureException(error));
};
