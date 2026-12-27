// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, expect, it } from "vitest";
import { printShippingLabel } from "@/lib/print-label";
import type { Shipment } from "@/types";

// Outside a browser, jsPDF saves into the current folder
const home = process.cwd();
const dir = mkdtempSync(join(tmpdir(), "label-"));
afterAll(() => {
  process.chdir(home);
  rmSync(dir, { recursive: true });
});

it("creates a one-page PDF label with a QR code", async () => {
  process.chdir(dir);
  await printShippingLabel({ trackingNumber: "FPABC234", receiverName: "Joy", destination: "Westlands", sender: "Shop" } as Shipment);
  const pdf = readFileSync("F&P-Label-FPABC234.pdf", "latin1");
  expect(pdf.startsWith("%PDF-")).toBe(true);
  expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(1);
  expect(pdf).toContain("(FPABC234)");
  expect(pdf).toContain("/Subtype /Image");
});
