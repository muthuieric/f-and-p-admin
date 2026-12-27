"use client";

import { useEffect, useState } from "react";

/** Re-renders regularly, so "5 min ago" labels and stale markers stay correct. */
export function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
