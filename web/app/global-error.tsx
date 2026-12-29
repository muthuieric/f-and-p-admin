"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/report-error";

/** Last resort: the root layout itself failed, so there are no styles or components here. */
export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => reportError(error), [error]);
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div role="alert" style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 20 }}>F&amp;P Courier couldn&apos;t load</h1>
          <p>Please try again. If it keeps happening, contact support.</p>
          <button onClick={reset} style={{ padding: "10px 20px", fontSize: 16 }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
