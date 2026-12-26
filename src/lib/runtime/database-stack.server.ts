import "server-only";

import {
  isContainerRunning,
  stopDockerStackContainer,
} from "@/lib/runtime/docker.server";
import {
  getRuntimeSelfHostedStackConfig,
  getRuntimeSelfHostedDockerConfig,
  setRuntimeSelfHostedStackConfig,
} from "@/lib/database/runtime.server";

export type StackContainerStatus = {
  name: string;
  role: "gotrue" | "postgrest" | "storage";
  configured: boolean;
  running: boolean;
};

/**
 * Liefert Status der Self-Hosted-Datenbank-Stack-Container (GoTrue + PostgREST).
 * Im Cloud-/externen-Postgres-Modus oder wenn der Stack noch nie hochgefahren
 * wurde, liefert `null`.
 */
export async function getDatabaseStackStatus(): Promise<StackContainerStatus[] | null> {
  const stack = await getRuntimeSelfHostedStackConfig();
  if (!stack) return null;

  const entries: StackContainerStatus[] = [];

  if (stack.gotrueContainer) {
    const running = await isContainerRunning(stack.gotrueContainer).catch(() => false);
    entries.push({
      name: stack.gotrueContainer,
      role: "gotrue",
      configured: true,
      running,
    });
  }
  if (stack.postgrestContainer) {
    const running = await isContainerRunning(stack.postgrestContainer).catch(() => false);
    entries.push({
      name: stack.postgrestContainer,
      role: "postgrest",
      configured: true,
      running,
    });
  }
  if (stack.storageContainer) {
    const running = await isContainerRunning(stack.storageContainer).catch(() => false);
    entries.push({
      name: stack.storageContainer,
      role: "storage",
      configured: true,
      running,
    });
  }

  return entries.length > 0 ? entries : null;
}

export type EnsureStackResult = {
  /** true, wenn der Stack laeuft (oder gar nicht self-hosted ist). */
  ok: boolean;
  /** Namen der Container, die in diesem Aufruf gestartet wurden. */
  started: string[];
  /** Maschinenlesbarer Grund, falls `ok === false`. */
  reason?: string;
};

// Reentrancy-Schutz: nur EIN Auto-Start gleichzeitig. Bei Erfolg kurze Cooldown-
// Phase, damit nicht jeder Request `docker`-Aufrufe ausloest.
let ensureInFlight: Promise<EnsureStackResult> | null = null;
let lastOkAt = 0;
const ENSURE_OK_TTL_MS =
  process.env.NODE_ENV === "development" ? 120_000 : 15_000;

/**
 * Stellt sicher, dass der Self-Hosted-Datenbank-Stack (Postgres + GoTrue +
 * PostgREST + Storage) laeuft. Gestoppte Container werden per `docker start`
 * reaktiviert; nach einem Docker-Daemon-Neustart fehlende Container werden aus
 * der gespeicherten Konfiguration neu erstellt (Daten-Volumes bleiben erhalten).
 * Es wird kein Schema neu installiert.
 *
 * Idempotent & gedrosselt: Mehrfachaufrufe innerhalb der Cooldown-Phase bzw.
 * parallele Aufrufe teilen sich denselben Lauf.
 */
export async function ensureSelfHostedStackRunning(): Promise<EnsureStackResult> {
  if (Date.now() - lastOkAt < ENSURE_OK_TTL_MS) {
    return { ok: true, started: [] };
  }
  if (ensureInFlight) return ensureInFlight;

  ensureInFlight = runEnsureSelfHostedStack()
    .then((result) => {
      if (result.ok) lastOkAt = Date.now();
      return result;
    })
    .finally(() => {
      ensureInFlight = null;
    });

  return ensureInFlight;
}

async function runEnsureSelfHostedStack(): Promise<EnsureStackResult> {
  const { resumeSelfHostedDatabaseStack } = await import(
    "@/app/configure/database/docker-actions"
  );
  return resumeSelfHostedDatabaseStack();
}

/**
 * Stoppt GoTrue- und PostgREST-Container des Self-Hosted Stacks (falls
 * vorhanden) und entfernt deren Routing-Konfiguration. Wird beim Wechsel
 * auf einen anderen Provider (Supabase Cloud / externer Postgres) aufgerufen,
 * damit kein Stack-Container im Hintergrund weiterlaeuft und sich nicht zwei
 * Datenbank-Endpunkte ueberlappen.
 *
 * Idempotent: erkennt fehlende Konfiguration und tut dann nichts.
 */
export async function tearDownDatabaseStackContainers(): Promise<void> {
  const stack = await getRuntimeSelfHostedStackConfig();
  if (!stack) return;

  if (stack.gotrueContainer) {
    await stopDockerStackContainer(stack.gotrueContainer);
  }
  if (stack.postgrestContainer) {
    await stopDockerStackContainer(stack.postgrestContainer);
  }
  if (stack.storageContainer) {
    await stopDockerStackContainer(stack.storageContainer);
  }

  // JWT-Secret behalten wir, damit ein spaeterer Restart die gleichen
  // Anon-/Service-Role-Tokens wiederverwendet (keine Token-Invalidierung
  // gegenueber Clients, die den Stack vielleicht spaeter wieder nutzen).
  await setRuntimeSelfHostedStackConfig({
    ...stack,
    // GoTrue/PostgREST sind weg, also keine startedAt-Stempel mehr halten.
    startedAt: null,
  });
}
