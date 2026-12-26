import "server-only";

import { access, constants } from "node:fs/promises";
import { join } from "node:path";

/**
 * EasyERP-Seite der serverseitigen Folien-Strecke.
 *
 * Der Dienst liegt als eigenständiges Bündel in .genoffice/slides-service.mjs —
 * gebaut von scripts/genoffice/build.mjs aus scripts/genoffice/slides-service/.
 * Darin läuft GenOffices Folien-Hauptprozess unverändert, mit einer Attrappe an
 * der Stelle von Electron. Anders als bei den Tabellen braucht es kein Rust:
 * das Foliemodell ist reines TypeScript.
 *
 * Fehlt das Bündel (es entsteht erst durch `npm run office:build` und ist nicht
 * eingecheckt), meldet `slidesServiceStatus()` das, und das Office-Modul bleibt
 * bei EasyERPs eigenem Folieneditor.
 */

const bundlePath = join(process.cwd(), ".genoffice", "slides-service.mjs");

/** Die Aufrufe, die scripts/genoffice/slides-service/entry.ts anbietet. */
type SlidesService = {
  ping(): { ok: true; channels: number; sessions: number };
  channels(): string[];
  open(input: {
    fileName: string;
    base64: string;
    fitWidthPx?: number;
  }): Promise<{ sessionId: string; open: unknown }>;
  invoke(input: {
    sessionId: string;
    channel: string;
    args?: readonly unknown[];
  }): Promise<{ result: unknown; events: readonly { channel: string; args: unknown[] }[] }>;
  save(sessionId: string): Promise<{
    ok: boolean;
    base64?: string;
    fileName?: string;
    slides?: unknown;
    error?: string;
  }>;
  close(sessionId: string): Promise<{ ok: true }>;
};

let servicePromise: Promise<SlidesService> | null = null;

async function exists(path: string): Promise<boolean> {
  try {
    await access(path, constants.R_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Lädt das Bündel einmal pro Prozess. Die geöffneten Präsentationen leben im
 * Modulzustand des Bündels, deshalb darf es genau eine Instanz geben.
 *
 * Der Pfad wird zur Laufzeit gebildet, damit der Bundler von Next.js nicht
 * versucht, die 6 MB einzuziehen.
 */
function loadService(): Promise<SlidesService> {
  if (servicePromise) return servicePromise;
  servicePromise = (async () => {
    const bundle = (await import(/* webpackIgnore: true */ `file://${bundlePath}`)) as SlidesService;
    bundle.ping();
    return bundle;
  })().catch((error: unknown) => {
    // Ein gescheiterter Ladeversuch darf nicht dauerhaft hängen bleiben: nach
    // einem `office:build` soll der nächste Aufruf es erneut versuchen.
    servicePromise = null;
    throw error;
  });
  return servicePromise;
}

export type SlidesServiceStatus =
  | { available: true; channels: number }
  | { available: false; reason: "not-built" | "broken"; detail?: string };

/** Ob GenOffice Slides in dieser Installation tragfähig ist. */
export async function slidesServiceStatus(): Promise<SlidesServiceStatus> {
  if (!(await exists(bundlePath))) return { available: false, reason: "not-built" };
  try {
    const service = await loadService();
    const { channels } = service.ping();
    return { available: true, channels };
  } catch (error) {
    return {
      available: false,
      reason: "broken",
      detail: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function slidesService(): Promise<SlidesService> {
  return loadService();
}
