import { describe, expect, it } from "vitest";
import { priceOf } from "@/lib/pricing";
import { redact } from "@/lib/redact";

const RULES = { enabled: true, base: 200, includedKm: 3, perKm: 40, includedKg: 5, perKg: 20, minimum: 250, roundTo: 10 };

describe("price examples", () => {
  // The same cases as server/test/system.test.js, so the two sums can't drift apart
  it("match what the API charges", () => {
    expect(priceOf(RULES, 2, 1)).toBe(250);
    expect(priceOf(RULES, 9.4, 7.5)).toBe(520);
    expect(priceOf({ ...RULES, roundTo: 1, minimum: 0 }, 3, 0)).toBe(200);
  });
  it("survive an empty rounding field", () => expect(priceOf({ ...RULES, roundTo: 0 }, 2, 1)).toBe(250));
});

it("hides phone numbers and emails in error alerts", () => {
  expect(redact("no route for 0712345678 or +254712345678, a.b@c.co.ke")).toBe("no route for [phone] or [phone], [email]");
});
