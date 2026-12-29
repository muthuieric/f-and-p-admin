"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/common/states";
import { reportError } from "@/lib/report-error";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportError(error), [error]);
  return <ErrorState title="This page hit a problem" error={error} onRetry={reset} />;
}
