"use client";

import { UserButton } from "@clerk/nextjs";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import QRCode from "react-qr-code";
import { useSWRConfig } from "swr";
import { Logo } from "@/components/brand/Logo";
import { TextField } from "@/components/common/form";
import { ErrorState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { useApi, useApiClient } from "@/lib/api";
import { errorMessage, TWO_STEP_EVENT } from "@/lib/http";
import type { TwoStepStatus } from "@/types";

const Card = ({ title, children }: { title: string; children: ReactNode }) => (
  <main className="grid min-h-dvh place-items-center bg-ground p-4">
    <div className="w-full max-w-md rounded-2xl bg-white p-6">
      <div className="mb-6 flex items-center justify-between"><Logo suffix="Dispatch" className="text-xl" /><UserButton /></div>
      <h1 className="font-display mb-3 text-4xl">{title}</h1>
      {children}
    </div>
  </main>
);

function CodeForm({ label, hint, button, send }: { label: string; hint?: string; button: string; send: (code: string) => Promise<void> }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await send(code);
    } catch (err) {
      setError(errorMessage(err));
      setCode("");
    }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="mt-4 space-y-4">
      <TextField label={label} hint={hint} error={error} required autoFocus autoComplete="one-time-code" maxLength={20} value={code} onChange={setCode} />
      <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy && <Loader2 aria-hidden className="animate-spin" />} {button}</Button>
    </form>
  );
}

function SetUp({ onDone }: { onDone: () => void }) {
  const api = useApiClient();
  const [secret, setSecret] = useState<{ secret: string; uri: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string>();

  const start = async () => {
    setError(undefined);
    try {
      setSecret(await api.post("/two-step/setup", {}));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  if (codes) {
    return (
      <Card title="Save these codes">
        <p className="text-stone-700">Each one lets you in once if you lose your phone. Print them or keep them in a password manager. They are not shown again.</p>
        <ul className="my-4 grid grid-cols-2 gap-2 rounded-xl bg-ground p-4 font-mono text-lg">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
        <Button variant="outline" size="lg" className="mb-3 w-full" onClick={() => window.print()}>Print</Button>
        <Button size="lg" className="w-full" onClick={onDone}>I have saved them</Button>
      </Card>
    );
  }
  if (!secret) {
    return (
      <Card title="Protect this account">
        <p className="text-stone-700">Admins can see every customer and all money. From now on you also need a code from your phone, so a stolen password is not enough.</p>
        <p className="mt-3 text-stone-700">First install an authenticator app, such as Google Authenticator or Microsoft Authenticator.</p>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-100 px-4 py-3 text-sm text-red-900">{error}</p>}
        <Button size="lg" className="mt-5 w-full" onClick={() => void start()}>Set it up</Button>
      </Card>
    );
  }
  return (
    <Card title="Scan with the app">
      <div className="mx-auto w-fit rounded-xl border border-stone-200 bg-white p-4"><QRCode value={secret.uri} size={192} aria-label="QR code for your authenticator app" /></div>
      <p className="mt-4 text-sm text-stone-700">Can&apos;t scan it? Type this key into the app: <span className="break-all font-mono font-semibold text-ink">{secret.secret.match(/.{1,4}/g)?.join(" ")}</span></p>
      <CodeForm label="6-digit code from the app" button="Turn it on" send={async (code) => setCodes((await api.post<{ recoveryCodes: string[] }>("/two-step/confirm", { code })).recoveryCodes)} />
    </Card>
  );
}

/** Nothing in the console loads until this sign-in has entered a code. The API checks it too. */
export function TwoStepGate({ children }: { children: ReactNode }) {
  const api = useApiClient();
  const router = useRouter();
  const { mutate: refreshAll } = useSWRConfig();
  const { data, error, mutate } = useApi<TwoStepStatus>("/two-step", { revalidateOnFocus: false });
  // Stays on the recovery codes until they are saved, although the sign-in is verified by then
  const [settingUp, setSettingUp] = useState(false);

  // The twelve hours can end while a page is open
  useEffect(() => {
    const again = () => void mutate();
    window.addEventListener(TWO_STEP_EVENT, again);
    return () => window.removeEventListener(TWO_STEP_EVENT, again);
  }, [mutate]);

  const locked = Boolean(data && !data.verified);
  if (locked && !data!.enabled && !settingUp) setSettingUp(true);

  const enter = async () => {
    await mutate();
    setSettingUp(false);
    router.refresh(); // pages made on the server were empty until now
    void refreshAll((key) => key !== "/two-step");
  };

  if (!data) {
    return error
      ? <Card title="Can't open the console"><ErrorState error={error} onRetry={() => void mutate()} /></Card>
      : <div role="status" aria-label="Loading" className="grid min-h-dvh place-items-center bg-ground"><Loader2 aria-hidden className="size-8 animate-spin text-brand-strong" /></div>;
  }
  if (settingUp) return <SetUp onDone={() => void enter()} />;
  if (!locked) return children;
  return (
    <Card title="Enter your code">
      <p className="text-stone-700">Open your authenticator app and type the code for F&amp;P Courier. This sign-in then stays open for 12 hours.</p>
      <CodeForm label="Code from the app" hint="Lost your phone? Type one of your recovery codes, or ask another admin to reset your two-step sign-in." button="Continue" send={async (code) => { await api.post("/two-step/verify", { code }); await enter(); }} />
    </Card>
  );
}
