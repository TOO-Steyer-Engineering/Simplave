/**
 * Anbindung der GenOffice-Editoren (genoffice.ai, Apache-2.0) an EasyERP.
 *
 * GenOffice liefert fünf Vite-Renderer, die der Desktop nur in Electron
 * verpackt. scripts/genoffice/build.mjs baut sie als Web-Bundles nach
 * public/genoffice/<app>/ und hängt scripts/genoffice/bridge.js ein. Diese
 * Datei ist die EasyERP-Seite derselben Brücke: Protokoll, Sprachabbildung und
 * die Frage, was ein Editor im Browser tatsächlich kann.
 */

import type { OfficeKind } from "./formats";

export const GENOFFICE_RELEASE = "v0.7.512";

/** Kanal-Kennung; muss zu scripts/genoffice/bridge.js passen. */
export const GENOFFICE_CHANNEL = "easyerp-genoffice";

export type GenOfficeAppId = "docs" | "sheets" | "slides" | "pdf" | "markdown";

const APP_FOR_KIND: Partial<Record<OfficeKind, GenOfficeAppId>> = {
  docx: "docs",
  doc: "docs",
  xlsx: "sheets",
  xls: "sheets",
  csv: "sheets",
  pptx: "slides",
  ppt: "slides",
  pdf: "pdf",
  markdown: "markdown",
  text: "markdown",
};

export function genofficeAppForKind(kind: OfficeKind): GenOfficeAppId | null {
  return APP_FOR_KIND[kind] ?? null;
}

/**
 * Wie weit ein Editor im Browser trägt.
 *
 * - `edit`   Öffnen, Bearbeiten und Zurückschreiben laufen vollständig.
 * - `view`   Anzeigen läuft, Zurückschreiben nicht — Speichern gibt das
 *            Original zurück.
 * - `none`   Der Editor braucht den Electron-Hauptprozess; EasyERP nimmt
 *            seinen eigenen Editor.
 */
export type GenOfficeSupport = "edit" | "view" | "none";

/**
 * Der Grund für die Abstufung liegt jeweils in GenOffice selbst — nachgeprüft
 * mit scripts/genoffice/probe.mjs gegen Release v0.7.512:
 *
 * - docs und markdown halten das Dokument im Renderer (docx-engine bzw.
 *   Markdown-Text). Eine Datei-Brücke genügt, Bearbeiten und Zurückschreiben
 *   laufen vollständig im Browser.
 * - sheets zeigt Univer im Renderer, liest und schreibt xlsx aber über einen
 *   Rust-Sidecar (calamine, IronCalc) und GenOffices Gateway. Beides läuft in
 *   EasyERP serverseitig hinter /api/office/sheets — deshalb "edit", aber nur
 *   wenn dieser Teil auch gebaut ist (siehe genofficeNeedsServer).
 * - pdf rendert mit pdf.js im Renderer, setzt eine gespeicherte Datei aber im
 *   Hauptprozess aus Bearbeitungsschritten zusammen (pdf-lib und PDFium).
 *   Anzeigen ja, Zurückschreiben nein.
 * - slides führt das Foliemodell im Hauptprozess: der Renderer schickt
 *   Bearbeitungsschritte hin und bekommt gerenderte Folien zurück. Dieser
 *   Hauptprozess läuft in EasyERP serverseitig hinter /api/office/slides — mit
 *   einer Electron-Attrappe, damit GenOffices Modul unverändert bleibt
 *   (scripts/genoffice/slides-service/). Deshalb "edit", aber nur wenn dieser
 *   Teil auch gebaut ist (siehe genofficeNeedsServer).
 */
export function genofficeSupport(app: GenOfficeAppId): GenOfficeSupport {
  switch (app) {
    case "docs":
    case "markdown":
    case "sheets":
    case "slides":
      return "edit";
    case "pdf":
      return "view";
  }
}

/**
 * Braucht die App den serverseitigen Teil? Tabellen und Folien: beide entstehen
 * erst durch `npm run office:build` und sind nicht eingecheckt (die Tabellen
 * brauchen zusätzlich eine plattformabhängige Rust-Binärdatei). Fehlt der Teil —
 * etwa in einem Container, in dem nicht gebaut wurde —, bleibt EasyERPs eigener
 * Editor aktiv, statt einen zu zeigen, der keine Datei öffnen kann.
 */
export function genofficeNeedsServer(app: GenOfficeAppId): boolean {
  return app === "sheets" || app === "slides";
}

const servicePromises = new Map<GenOfficeAppId, Promise<boolean>>();

/** Fragt die Route der App, ob ihr serverseitiger Teil tragfähig ist. */
export function loadGenOfficeServiceAvailable(app: GenOfficeAppId): Promise<boolean> {
  const cached = servicePromises.get(app);
  if (cached) return cached;
  const pending = fetch(`/api/office/${app}`, { cache: "no-store" })
    .then((response) => (response.ok ? response.json() : null))
    .then((status: { available?: boolean } | null) => status?.available === true)
    .catch(() => false);
  servicePromises.set(app, pending);
  return pending;
}

/** @deprecated Nimm loadGenOfficeServiceAvailable("sheets"). */
export function loadSheetsServiceAvailable(): Promise<boolean> {
  return loadGenOfficeServiceAvailable("sheets");
}

/** GenOffice kennt nicht alle EasyERP-Sprachen; der Rest läuft auf Englisch. */
const LANGUAGES = new Set(["zh", "en", "ja", "ko", "fr", "de", "es", "th", "id", "ru", "ar"]);

export function genofficeLanguage(locale: string): string {
  const short = locale.toLowerCase().split("-")[0] ?? "en";
  return LANGUAGES.has(short) ? short : "en";
}

/**
 * Virtueller Pfad für die Brücke. GenOffice erwartet überall einen Dateipfad
 * (die Desktop-Variante liest damit von der Platte); im Browser ist er nur ein
 * stabiler Schlüssel für dieselbe Datei.
 */
export function genofficeVirtualPath(fileName: string): string {
  return `/easyerp/${fileName}`;
}

export function genofficeAppUrl(app: GenOfficeAppId): string {
  return `/genoffice/${app}/index.html`;
}

/* ------------------------------------------------------------------ Protokoll */

export type GenOfficeRequest = {
  channel: typeof GENOFFICE_CHANNEL;
  app: GenOfficeAppId;
  kind: "request";
  id: string;
  method: string;
  args: Record<string, unknown>;
};

export type GenOfficeNotify = {
  channel: typeof GENOFFICE_CHANNEL;
  app: GenOfficeAppId;
  kind: "notify";
  event: string;
  payload: Record<string, unknown>;
};

export type GenOfficeReady = {
  channel: typeof GENOFFICE_CHANNEL;
  app: GenOfficeAppId;
  kind: "ready";
};

export type GenOfficeMessage = GenOfficeRequest | GenOfficeNotify | GenOfficeReady;

export function isGenOfficeMessage(value: unknown): value is GenOfficeMessage {
  if (!value || typeof value !== "object") return false;
  const message = value as { channel?: unknown; kind?: unknown };
  return message.channel === GENOFFICE_CHANNEL && typeof message.kind === "string";
}

/* --------------------------------------------------------------- Verfügbarkeit */

export type GenOfficeManifest = {
  release: string;
  builtAt: string;
  apps: { id: GenOfficeAppId; kinds: OfficeKind[] }[];
};

let manifestPromise: Promise<GenOfficeManifest | null> | null = null;

/**
 * public/genoffice/ entsteht erst durch `npm run office:build` und ist nicht
 * eingecheckt. Fehlt es, bleibt EasyERP bei seinen eigenen Editoren, statt
 * einen leeren Rahmen zu zeigen.
 */
export function loadGenOfficeManifest(): Promise<GenOfficeManifest | null> {
  if (manifestPromise) return manifestPromise;
  manifestPromise = fetch("/genoffice/manifest.json", { cache: "force-cache" })
    .then((response) => (response.ok ? (response.json() as Promise<GenOfficeManifest>) : null))
    .catch(() => null);
  return manifestPromise;
}

/** Nur für Tests: gecachte Verfügbarkeitsantworten verwerfen. */
export function resetGenOfficeManifestCache(): void {
  manifestPromise = null;
  servicePromises.clear();
}
