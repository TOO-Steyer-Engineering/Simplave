"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { reloadOnceForStaleBuild } from "@/lib/app/stale-build-reload";

/**
 * Root Error Boundary – fängt Fehler im Root-Layout und Layout-nahen Bereichen.
 * Trennt Root-/Layout-Fehler von normalen Segment-Fehlern.
 * Next.js 16: unstable_retry bevorzugt; Fallback auf reset + router.refresh.
 */

export default function GlobalError({
  error,
  reset,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  reset?: () => void;
  unstable_retry?: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    reloadOnceForStaleBuild(error);
  }, [error]);

  const handleRetry = () => {
    if (typeof unstable_retry === "function") {
      unstable_retry();
    } else if (typeof reset === "function") {
      reset();
    } else {
      router.refresh();
    }
  };

  return (
    <html lang="de">
      <body className="flex min-h-screen flex-col items-center justify-center bg-[var(--shell-canvas-bg,#f8fafc)] p-6 text-[var(--shell-text-primary,#0f172a)]">
        <h1 className="text-xl font-semibold">Ein Fehler ist aufgetreten</h1>
        <p className="mt-2 text-sm text-[var(--shell-text-secondary,#475569)]">
          Die Anwendung konnte nicht geladen werden.
        </p>
        <div className="mt-4 max-w-lg rounded-lg border border-[var(--shell-border-subtle,#e2e8f0)] bg-[var(--shell-card-bg,#fff)] p-4">
          <pre className="whitespace-pre-wrap text-xs text-[var(--status-bad-fg)]">
            {error.message}
          </pre>
          {error.digest && (
            <p className="mt-2 text-xs text-[var(--shell-text-secondary,#64748b)]">
              Digest: {error.digest}
            </p>
          )}
        </div>
        <button
          onClick={handleRetry}
          className="mt-6 rounded-lg bg-[var(--theme-brand-primary,#2563eb)] px-4 py-2 text-sm text-white hover:opacity-90"
        >
          Erneut versuchen
        </button>
      </body>
    </html>
  );
}
