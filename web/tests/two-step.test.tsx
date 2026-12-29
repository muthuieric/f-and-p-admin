import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TwoStepGate } from "@/components/layout/TwoStepGate";
import { request } from "@/lib/http";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const getToken = vi.hoisted(() => async () => "token");
vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ getToken, isLoaded: true, userId: "u1" }), UserButton: () => null }));

let state: { required: boolean; enabled: boolean; verified: boolean; recoveryCodesLeft: number | null };
beforeEach(() => {
  refresh.mockReset();
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
    if (url.endsWith("/two-step")) return answer(200, state);
    if (url.endsWith("/setup")) return answer(200, { secret: "ABCDEFGH", uri: "otpauth://totp/x?secret=ABCDEFGH" });
    if (url.endsWith("/confirm") || url.endsWith("/verify")) {
      if (JSON.parse(String(init.body)).code !== "123456") return answer(400, { code: "WRONG_CODE", detail: "That code isn't right." });
      state = { ...state, enabled: true, verified: true };
      return answer(200, url.endsWith("/confirm") ? { recoveryCodes: ["AAAAA-BBBBB"] } : { success: true });
    }
    return answer(403, { code: "TWO_STEP_REQUIRED", detail: "Enter the code." });
  }));
});
afterEach(cleanup);

const open = () => render(<SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}><TwoStepGate><p>Customer list</p></TwoStepGate></SWRConfig>);
const enter = (label: RegExp, code: string, button: RegExp) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: button }));
};

it("sets up the app, and shows the console only after the recovery codes were saved", async () => {
  state = { required: true, enabled: false, verified: false, recoveryCodesLeft: null };
  open();
  fireEvent.click(await screen.findByRole("button", { name: /set it up/i }));
  expect(await screen.findByText("ABCD EFGH")).toBeTruthy();
  enter(/6-digit code/i, "123456", /turn it on/i);
  expect(await screen.findByText("AAAAA-BBBBB")).toBeTruthy();
  expect(screen.queryByText("Customer list")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /saved them/i }));
  expect(await screen.findByText("Customer list")).toBeTruthy();
});

it("asks for a code, refuses a wrong one, and locks again when the time is over", async () => {
  state = { required: true, enabled: true, verified: false, recoveryCodesLeft: null };
  open();
  await screen.findByLabelText(/code from the app/i);
  expect(screen.queryByText("Customer list")).toBeNull();
  enter(/code from the app/i, "000000", /continue/i);
  expect(await screen.findByText("That code isn't right.")).toBeTruthy();
  enter(/code from the app/i, "123456", /continue/i);
  expect(await screen.findByText("Customer list")).toBeTruthy();
  expect(refresh).toHaveBeenCalled();

  state = { ...state, verified: false };
  await request("/shipments").catch(() => {});
  await waitFor(() => expect(screen.queryByText("Customer list")).toBeNull());
});

it("stays out of the way when it is switched off", async () => {
  state = { required: false, enabled: false, verified: true, recoveryCodesLeft: 0 };
  open();
  expect(await screen.findByText("Customer list")).toBeTruthy();
});
