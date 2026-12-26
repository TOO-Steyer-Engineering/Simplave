"use client";

import * as React from "react";
import {
  type DatabaseSchemaInstallationStatus,
  type DatabaseSchemaState,
} from "@/lib/database/config";
import { isTransientSchemaInstallErrorMessage } from "@/lib/database/schema-install-errors";

export type SchemaInstallStatusResponse = {
  installation: DatabaseSchemaInstallationStatus | null;
  state: DatabaseSchemaState;
  ready: boolean;
  stackReady: boolean;
  lastError: string | null;
  pendingMigrationCount?: number;
};

const POLL_INTERVAL_MS = 800;
/** Nach transientem Fehler weiter pollenen — Hintergrundjob kann noch erfolgreich enden. */
const TRANSIENT_ERROR_GRACE_ATTEMPTS = 90;
/**
 * Während großer Migrationen antwortet der Status-Endpunkt teils mit 500 oder gar nicht.
 * Solche Aussetzer dürfen das Polling nicht beenden, sonst bleibt die Anzeige stehen.
 */
const FETCH_FAILURE_GRACE_ATTEMPTS = 60;
const FETCH_FAILURE_MAX_DELAY_MS = 10_000;

async function fetchSchemaInstallStatus(): Promise<SchemaInstallStatusResponse | null> {
  try {
    const response = await fetch("/api/runtime/schema-status", { cache: "no-store" });
    if (!response.ok) return null;
    return (await response.json()) as SchemaInstallStatusResponse;
  } catch {
    return null;
  }
}

function appendInstallationLogLine(
  lines: string[],
  installation: DatabaseSchemaInstallationStatus | null,
): string[] {
  if (!installation) return lines;

  let line: string | null = null;
  if (installation.currentMigrationName) {
    line = installation.message
      ? `${installation.currentMigrationName} — ${installation.message}`
      : installation.currentMigrationName;
  } else if (installation.message) {
    line = installation.message;
  }

  if (!line || lines.at(-1) === line) return lines;
  return [...lines, line];
}

export function isSuccessfulSchemaInstallStatus(result: {
  ready: boolean;
  installation?: { phase?: string | null } | null;
}): boolean {
  return result.ready || result.installation?.phase === "completed";
}

/** True only while the installer is actually running — completed/error never stay “please wait”. */
export function isSchemaInstallInProgress(
  installation: { active?: boolean | null; phase?: string | null } | null | undefined,
): boolean {
  if (!installation) return false;
  if (installation.phase === "completed" || installation.phase === "error") return false;
  return (
    Boolean(installation.active) ||
    installation.phase === "connecting" ||
    installation.phase === "installing" ||
    installation.phase === "saving_config"
  );
}

export function useLiveSchemaInstallStatus(
  initialInstallation: DatabaseSchemaInstallationStatus | null,
  initialReady = false,
) {
  const [installation, setInstallation] =
    React.useState<DatabaseSchemaInstallationStatus | null>(initialInstallation);
  const [schemaReady, setSchemaReady] = React.useState(initialReady);
  const [logLines, setLogLines] = React.useState<string[]>([]);
  const pollingRef = React.useRef(false);
  const loopRunningRef = React.useRef(false);
  const pollTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    setInstallation(initialInstallation);
    if (initialInstallation?.currentMigrationName) {
      setLogLines((prev) => appendInstallationLogLine(prev, initialInstallation));
    }
  }, [initialInstallation]);

  React.useEffect(() => {
    setSchemaReady(initialReady);
  }, [initialReady]);

  const applyStatus = React.useCallback((result: SchemaInstallStatusResponse) => {
    if (result.installation) {
      setInstallation(result.installation);
      setLogLines((prev) => appendInstallationLogLine(prev, result.installation));
    }
    setSchemaReady(result.ready);
    return result;
  }, []);

  const runPollLoop = React.useCallback(async () => {
    let attempts = 0;
    let transientErrorAttempts = 0;
    let fetchFailures = 0;
    while (pollingRef.current && attempts < 4000) {
      const result = await fetchSchemaInstallStatus();
      if (!result) {
        fetchFailures += 1;
        if (fetchFailures > FETCH_FAILURE_GRACE_ATTEMPTS) break;
        const delay = Math.min(POLL_INTERVAL_MS * 2 ** fetchFailures, FETCH_FAILURE_MAX_DELAY_MS);
        await new Promise<void>((resolve) => {
          pollTimerRef.current = window.setTimeout(resolve, delay);
        });
        continue;
      }
      fetchFailures = 0;

      applyStatus(result);

      if (isSuccessfulSchemaInstallStatus(result)) {
        return result;
      }

      const phase = result.installation?.phase;
      if (phase === "error" || (result.state === "error" && !result.installation?.active)) {
        const transient = isTransientSchemaInstallErrorMessage(
          result.installation?.message ?? result.lastError,
        );
        if (transient && transientErrorAttempts < TRANSIENT_ERROR_GRACE_ATTEMPTS) {
          transientErrorAttempts += 1;
          attempts += 1;
          await new Promise<void>((resolve) => {
            pollTimerRef.current = window.setTimeout(resolve, POLL_INTERVAL_MS);
          });
          continue;
        }
        return result;
      }

      if (!result.installation?.active && result.state === "installed") {
        return result;
      }

      attempts += 1;
      await new Promise<void>((resolve) => {
        pollTimerRef.current = window.setTimeout(resolve, POLL_INTERVAL_MS);
      });
    }
    return null;
  }, [applyStatus]);

  const pollLoop = React.useCallback(async () => {
    loopRunningRef.current = true;
    try {
      return await runPollLoop();
    } finally {
      loopRunningRef.current = false;
    }
  }, [runPollLoop]);

  const startPolling = React.useCallback(() => {
    pollingRef.current = true;
    return pollLoop();
  }, [pollLoop]);

  const stopPolling = React.useCallback(() => {
    pollingRef.current = false;
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    if (!installation?.active) return;

    pollingRef.current = true;
    void pollLoop();

    return () => {
      stopPolling();
    };
  }, [installation?.active, pollLoop, stopPolling]);

  React.useEffect(() => () => stopPolling(), [stopPolling]);

  const resetLog = React.useCallback(() => {
    setLogLines([]);
  }, []);

  const refreshOnce = React.useCallback(async () => {
    const result = await fetchSchemaInstallStatus();
    if (!result) return null;
    applyStatus(result);
    // Ist das Polling zuvor abgebrochen, holt ein manueller Abruf es zurück.
    if (isSchemaInstallInProgress(result.installation) && !loopRunningRef.current) {
      pollingRef.current = true;
      void pollLoop();
    }
    return result;
  }, [applyStatus, pollLoop]);

  return {
    installation,
    schemaReady,
    logLines,
    setInstallation,
    resetLog,
    startPolling,
    stopPolling,
    refreshOnce,
  };
}
