"use client";

import { useEffect } from "react";

const CHUNK_FAILURE_PATTERN = /loading chunk [\da-f]+ failed|chunkloaderror/i;

function isChunkLoadFailure(message: string): boolean {
  return CHUNK_FAILURE_PATTERN.test(message);
}

/**
 * Nach Deploy/Rebuild referenzieren alte Tabs noch veraltete Webpack-Chunks.
 * Einmaliger Reload statt dauerhaftem „Loading chunk … failed“.
 */
export function ChunkLoadRecovery() {
  useEffect(() => {
    let reloading = false;

    function maybeReload(message: string) {
      if (reloading || !isChunkLoadFailure(message)) return;
      reloading = true;
      window.location.reload();
    }

    function onError(event: ErrorEvent) {
      maybeReload(event.message ?? "");
    }

    function onRejection(event: PromiseRejectionEvent) {
      const reason = event.reason;
      const message =
        typeof reason === "string"
          ? reason
          : reason instanceof Error
            ? reason.message
            : String(reason ?? "");
      maybeReload(message);
    }

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return null;
}
