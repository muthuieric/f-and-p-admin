const SENSITIVE_KEY = /pass|secret|token|authorization|cookie|signature|phone|email|address|receipt|name$/i;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const PHONE = /\+?\b(?:254|0)[17]\d{8}\b/g;
const SECRET_PARAM = /([?&](?:secret|token|key|access_token)=)[^&\s"]+/gi;

export function redactText(text) {
  return String(text).replace(SECRET_PARAM, '$1[redacted]').replace(EMAIL, '[email]').replace(PHONE, '[phone]');
}

export function redact(value, depth = 0) {
  if (value == null || typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'string') return redactText(value);
  if (depth > 4) return '[truncated]';
  if (value instanceof Error) {
    return { name: value.name, code: value.code, message: redactText(value.message), stack: redactText(value.stack ?? '') };
  }
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => redact(v, depth + 1));
  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, SENSITIVE_KEY.test(k) && k !== 'name' ? '[redacted]' : redact(v, depth + 1)]),
    );
  }
  return String(value);
}

let report = () => {};
/** Also passes every logged error to `fn`, e.g. an alerting service. */
export const onErrorLogged = (fn) => { report = fn; };

const write = (level) => (message, fields = {}) => {
  if (level === 'error') report(message, fields);
  if (process.env.LOG_LEVEL === 'silent') return;
  const line = JSON.stringify({ time: new Date().toISOString(), level, message, ...redact(fields) });
  (level === 'error' ? console.error : console.log)(line);
};

export const logger = { info: write('info'), warn: write('warn'), error: write('error') };
