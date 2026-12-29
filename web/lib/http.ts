import { API_URL } from "./config";

/** An API failure. `message` is always safe to show to the user. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly correlationId?: string,
    readonly fields: { field: string; message: string }[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Sent to the page when the API wants an authenticator code first. */
export const TWO_STEP_EVENT = "two-step-required";

const RETRYABLE = new Set([0, 408, 429, 502, 503, 504]);
const MAX_ATTEMPTS = 3;
const TIMEOUT_MS = 20_000;

/** 0.4s, 0.8s, 1.6s..., with jitter so clients don't all retry at the same moment. */
export const backoffDelay = (attempt: number, random = Math.random()) => 400 * 2 ** attempt * (0.5 + random / 2);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function once<T>(url: string, init: RequestInit, blob = false): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0, "NETWORK");
  }
  if (res.status === 204) return undefined as T;
  if (blob && res.ok) return (await res.blob()) as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    if (body?.code === "TWO_STEP_REQUIRED" && typeof window !== "undefined") window.dispatchEvent(new Event(TWO_STEP_EVENT));
    throw new ApiError(
      body?.detail ?? body?.error ?? "Something went wrong. Please try again.",
      res.status,
      body?.code ?? "UNKNOWN",
      body?.correlationId ?? res.headers.get("x-correlation-id") ?? undefined,
      body?.errors,
    );
  }
  return body as T;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  getToken?: () => Promise<string | null>;
  /** Reuse one key when retrying the same user action, so it only happens once. */
  idempotencyKey?: string;
  /** Skip the browser's copy, after something was changed */
  fresh?: boolean;
  /** Return the file itself instead of reading it as JSON */
  blob?: boolean;
}

export async function request<T>(path: string, { method = "GET", body, getToken, idempotencyKey, blob, fresh }: RequestOptions = {}): Promise<T> {
  const url = `${API_URL}${path.startsWith("/") ? path : `/${path}`}`;
  for (let attempt = 0; ; attempt++) {
    const token = await getToken?.();
    const headers: Record<string, string> = { "X-Correlation-Id": crypto.randomUUID() };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
    try {
      return await once<T>(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), ...(fresh && { cache: "reload" as const }) }, blob);
    } catch (error) {
      // Only reads are retried automatically: repeating a write could do it twice
      const canRetry = method === "GET" && error instanceof ApiError && RETRYABLE.has(error.status);
      if (!canRetry || attempt + 1 >= MAX_ATTEMPTS) throw error;
      await sleep(backoffDelay(attempt));
    }
  }
}

export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
