"use client";

import { ErrorState } from "@/components/common/states";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorState title="This page hit a problem" error={error} onRetry={reset} />;
}
