import "server-only";

import { access, constants } from "node:fs/promises";
import { join } from "node:path";

/**
 * EasyERP-Seite der serverseitigen Tabellen-Strecke.
 *
 * Der eigentliche Dienst liegt als eigenständiges Bündel in
 * .genoffice/sheets-service.mjs — gebaut von scripts/genoffice/build.mjs aus
 * scripts/genoffice/sheets-service/entry.ts. Der Umweg über ein Bündel hält die
 * ~11.000 Zeilen GenOffice-Gateway aus EasyERPs Typprüfung und Bundling heraus;
 * diese Datei kennt davon nur die Aufrufe.
 *
 * Beides — Bündel und Rust-Binärdatei — entsteht erst durch
 * `npm run office:build` und ist nicht eingecheckt. Fehlt eines, meldet
 * `sheetsServiceStatus()` das, und das Office-Modul bleibt bei EasyERPs eigenem
 * Tabelleneditor statt einen Editor zu zeigen, der nichts öffnen kann.
 */

const serverRoot = join(process.cwd(), ".genoffice");
const bundlePath = join(serverRoot, "sheets-service.mjs");

/**
 * Die Binärdatei ist plattformabhängig, das Verzeichnis kann aber mehrere
 * enthalten: der Docker-Simulator liest denselben Ordner wie der macOS-Host.
 * Deshalb gewinnt der Name mit Plattform und Architektur; `xlsx-sidecar` bleibt
 * die Vorgabe für Installationen mit genau einer Binärdatei (etwa Produktion).
 */
const sidecarCandidates = [
  join(serverRoot, `xlsx-sidecar-${process.platform}-${process.arch}`),
  join(serverRoot, "xlsx-sidecar"),
];

/** Die Aufrufe, die scripts/genoffice/sheets-service/entry.ts anbietet. */
type SheetsService = {
  configure(options: { sidecarPath: string }): void;
  ping(): Promise<{ ok: true; sessions: number }>;
  open(input: { bytes: Buffer; fileName: string; locale?: string }): Promise<unknown>;
  close(input: { sessionId: string }): Promise<{ closed: true }>;
  readRange(input: unknown): Promise<unknown>;
  readFormulas(input: unknown): Promise<unknown>;
  readMedia(input: unknown): Promise<unknown>;
  readPivot(input: unknown): Promise<unknown>;
  recalc(input: unknown): Promise<unknown>;
  save(input: {
    sessionId: string;
    request: unknown;
    fileName?: string;
    locale?: string;
  }): Promise<{ canceled: false; file: unknown; touchedEntries: readonly string[]; base64: string }>;
};

let servicePromise: Promise<SheetsService> | null = null;

async function isExecutable(path: string): Promise<boolean> {
  try {
    await access(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path, constants.R_OK);
    return true;
  } catch {
    return false;
  }
}

async function findSidecar(): Promise<string | null> {
  for (const candidate of sidecarCandidates) {
    if (await isExecutable(candidate)) return candidate;
  }
  return null;
}

/**
 * Lädt das Bündel einmal pro Prozess. Die Sitzungen der Arbeitsmappen leben im
 * Modul-Zustand des Bündels, deshalb darf es genau eine Instanz geben.
 *
 * Das Bündel liegt außerhalb des Next.js-Graphen; der Pfad wird zur Laufzeit
 * berechnet, damit der Bundler nicht versucht, es einzuziehen.
 */
function loadService(): Promise<SheetsService> {
  if (servicePromise) return servicePromise;
  servicePromise = (async () => {
    const sidecarPath = await findSidecar();
    if (!sidecarPath) throw new Error("Keine passende xlsx-Sidecar-Binärdatei in .genoffice/.");
    const bundle = (await import(/* webpackIgnore: true */ `file://${bundlePath}`)) as SheetsService;
    bundle.configure({ sidecarPath });
    return bundle;
  })().catch((error: unknown) => {
    // Ein gescheiterter Ladeversuch darf nicht dauerhaft hängen bleiben: nach
    // einem `office:build` soll der nächste Aufruf es erneut versuchen.
    servicePromise = null;
    throw error;
  });
  return servicePromise;
}

export type SheetsServiceStatus =
  | { available: true }
  | { available: false; reason: "not-built" | "no-sidecar" | "broken"; detail?: string };

/**
 * Ob GenOffice Sheets in dieser Installation tragfähig ist. Wird bei jedem
 * Öffnen gefragt, weil die Antwort vom Deployment abhängt: die Rust-Binärdatei
 * ist plattformabhängig und fehlt im Container, wenn dort nicht gebaut wurde.
 */
export async function sheetsServiceStatus(): Promise<SheetsServiceStatus> {
  if (!(await exists(bundlePath))) return { available: false, reason: "not-built" };
  if (!(await findSidecar())) return { available: false, reason: "no-sidecar" };
  try {
    const service = await loadService();
    await service.ping();
    return { available: true };
  } catch (error) {
    return {
      available: false,
      reason: "broken",
      detail: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function sheetsService(): Promise<SheetsService> {
  return loadService();
}
