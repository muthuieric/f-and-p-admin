import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, backoffDelay, errorMessage, request } from "@/lib/http";

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const stubFetch = (...results: (Response | Error)[]) => {
  const mock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => {
    const next = results.shift();
    if (!next || next instanceof Error) throw next ?? new Error("no more responses");
    return next;
  });
  vi.stubGlobal("fetch", mock);
  return mock;
};

describe("request", () => {
  beforeEach(() => {
    vi.stubGlobal("setTimeout", (fn: () => void) => queueMicrotask(fn));
  });

  it("retries a read that fails temporarily", async () => {
    const fetch = stubFetch(new TypeError("offline"), json(503, {}), json(200, { ok: true }));
    await expect(request("/x")).resolves.toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("gives up after three attempts", async () => {
    const fetch = stubFetch(json(503, {}), json(503, {}), json(503, { detail: "Busy" }), json(200, {}));
    await expect(request("/x")).rejects.toMatchObject({ status: 503, message: "Busy" });
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("never repeats a write", async () => {
    const fetch = stubFetch(json(503, {}), json(200, {}));
    await expect(request("/x", { method: "POST", body: {} })).rejects.toBeInstanceOf(ApiError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("does not retry a refused read", async () => {
    const fetch = stubFetch(json(403, { detail: "No access" }));
    await expect(request("/x")).rejects.toMatchObject({ status: 403 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("sends the token, correlation id and idempotency key", async () => {
    const fetch = stubFetch(json(200, {}));
    await request("/x", { method: "POST", body: { a: 1 }, getToken: async () => "tok", idempotencyKey: "key-1" });
    const headers = fetch.mock.calls[0][1].headers as Record<string, string>;
    expect(headers).toMatchObject({ Authorization: "Bearer tok", "Idempotency-Key": "key-1", "Content-Type": "application/json" });
    expect(headers["X-Correlation-Id"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("keeps the correlation id and field errors", async () => {
    stubFetch(json(400, { detail: "Check the form", code: "VALIDATION", correlationId: "c-1", errors: [{ field: "phone", message: "Required" }] }));
    await expect(request("/x")).rejects.toMatchObject({ code: "VALIDATION", correlationId: "c-1", fields: [{ field: "phone", message: "Required" }] });
  });
});

it("never shows an unexpected error's own text", () => {
  expect(errorMessage(new Error("TypeError: x is undefined at foo.js:1"))).toBe("Something went wrong. Please try again.");
});

it("backs off exponentially, with jitter", () => {
  expect(backoffDelay(0, 1)).toBe(400);
  expect(backoffDelay(2, 1)).toBe(1600);
  expect(backoffDelay(2, 0)).toBe(800);
});
