/**
 * Serverseitige Folien-Strecke für den GenOffice-Editor.
 *
 * GenOffice Slides zeigt im Renderer nur fertige Render-Bäume. Das Foliemodell,
 * das pptx liest, Bearbeitungen anwendet und wieder pptx schreibt, sitzt im
 * Electron-Hauptprozess (`apps/slides/src/main/slides-main.ts`, ~4.200 Zeilen).
 * Im Browser gibt es keinen — deshalb läuft jenes Modul hier im Node-Prozess
 * von Simplave, mit `electron-shim.ts` an der Stelle von Electron.
 *
 * Der Aufbau folgt der Tabellen-Strecke (`../sheets-service/entry.ts`):
 * absichtlich nicht unter src/, absichtlich nicht von Next.js typgeprüft,
 * gebündelt von scripts/genoffice/build.mjs zu einer eigenständigen .mjs.
 *
 * Was der Desktop hier zusätzlich tut und wir bewusst weglassen:
 *
 * - Dateidialoge. Die Bytes kommen aus dem Dokumentenspeicher, das Ziel
 *   bestimmt die Simplave-Hülle.
 * - Drucken und PDF-Export. Dafür öffnet der Desktop ein verstecktes Fenster;
 *   im ERP druckt der Browser.
 * - Präsentationsmodus über zwei Fenster, Bildschirmaufnahme, KI und die
 *   Zwischenablage des Betriebssystems.
 */

import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  FakeWebContents,
  forgetWebContents,
  invokeChannel,
  registeredChannels,
} from "./electron-shim";

import { registerSlidesIpc } from "../../../vendor/genoffice/apps/slides/src/main/slides-main";

/* ------------------------------------------------------------------ Aufbau */

let registered = false;

/**
 * Die Kanäle registriert GenOffice einmal pro Prozess. Ein zweiter Lauf würde
 * die Handler nur überschreiben, kostet aber Zeit — deshalb der Merker.
 */
function ensureRegistered(): void {
  if (registered) return;
  registerSlidesIpc();
  registered = true;
}

/* --------------------------------------------------------------- Sitzungen */

interface SessionInfo {
  /** Eigener Ordner unter TMP; fällt beim Schließen komplett weg. */
  readonly dir: string;
  /** Die Datei, die GenOffice geöffnet hat und beim Speichern überschreibt. */
  readonly path: string;
  readonly fileName: string;
  /** Der Renderer, den GenOffice zu sehen glaubt — sein Sitzungsschlüssel. */
  readonly sender: FakeWebContents;
  lastUsed: number;
}

const sessions = new Map<string, SessionInfo>();

/**
 * Grenzen wie bei den Tabellen: eine geöffnete Präsentation hält ihr komplettes
 * Archiv im Speicher, dazu bis zu 50 Schritte Rückgängig-Verlauf.
 */
const MAX_SESSIONS = 12;
const IDLE_MS = 30 * 60 * 1000;

/**
 * Der Name trägt die Benutzerkennung. Sonst legt der erste Prozess das
 * Verzeichnis an, und jeder andere Benutzer scheitert darin an „EACCES:
 * permission denied, mkdir" — auf dem Server genau so passiert: der Prüflauf
 * lief als root, die Anwendung läuft als easyerp.
 */
function sessionRoot(): string {
  const user = typeof process.getuid === "function" ? process.getuid() : "shared";
  return join(tmpdir(), `easyerp-genoffice-slides-${user}`, "sessions");
}

async function dropSession(id: string): Promise<void> {
  const session = sessions.get(id);
  if (!session) return;
  sessions.delete(id);
  forgetWebContents(session.sender);
  await rm(session.dir, { recursive: true, force: true }).catch(() => {});
}

/** Alte und überzählige Sitzungen räumen, bevor eine neue entsteht. */
async function evictStale(): Promise<void> {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (now - session.lastUsed > IDLE_MS) await dropSession(id);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldest = [...sessions.entries()].sort((a, b) => a[1].lastUsed - b[1].lastUsed)[0];
    if (!oldest) break;
    await dropSession(oldest[0]);
  }
}

function requireSession(id: string): SessionInfo {
  const session = sessions.get(id);
  if (!session) throw new Error("Sitzung unbekannt oder abgelaufen");
  session.lastUsed = Date.now();
  return session;
}

/* -------------------------------------------------------- Erlaubte Kanäle */

/**
 * Der Browser darf nicht jeden Kanal ansprechen.
 *
 * `slides:files-read` etwa liest einen beliebigen Pfad von der Platte — im
 * Desktop harmlos, auf einem Server nicht. Deshalb: alles unter `slides:` außer
 * dem, was hier abgewiesen wird; `ai:`, `project:` und `app:` gar nicht.
 */
const DENIED = [
  "slides:files-", // liest Pfade vom Dateisystem
  "slides:open", // Dateidialog; öffnen läuft über open()
  "slides:save", // läuft über save(), damit die Bytes zurückkommen
  "slides:export-", // Export schreibt auf die Platte
  "slides:pick-", // Dialoge
  "slides:print",
  "slides:presenter-",
  "slides:audience-",
  "slides:insert-", // Dialoge für Bild, Medien, 3D
  "slides:cloud-",
  "slides:html-to-pptx",
  "slides:show-fullscreen",
  "slides:native-clipboard",
  "slides:clipboard-external",
  "slides:consume-pending-open",
];

function channelAllowed(channel: string): boolean {
  if (!channel.startsWith("slides:")) return false;
  return !DENIED.some((prefix) => channel.startsWith(prefix));
}

/* ------------------------------------------------------------- Schnittstelle */

export interface OpenRequest {
  readonly fileName: string;
  readonly base64: string;
  /** Breite, auf die GenOffice die Render-Bäume rechnet (Renderer: 1280). */
  readonly fitWidthPx?: number;
}

export interface OpenResponse {
  readonly sessionId: string;
  readonly open: unknown;
}

/** Öffnet eine pptx-Datei und legt die Sitzung an. */
export async function open(request: OpenRequest): Promise<OpenResponse> {
  ensureRegistered();
  await evictStale();

  const sessionId = randomUUID();
  const dir = join(sessionRoot(), sessionId);
  // Fremde Dokumente liegen hier kurz auf der Platte — nur der eigene Benutzer.
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const safeName = request.fileName.replace(/[^\w.\-]+/g, "_") || "Praesentation.pptx";
  const path = join(dir, safeName);
  await writeFile(path, Buffer.from(request.base64, "base64"));

  const sender = new FakeWebContents();
  const result = await invokeChannel(sender, "slides:open-path", [
    path,
    request.fitWidthPx ?? 1280,
  ]);
  if (!result) {
    forgetWebContents(sender);
    await rm(dir, { recursive: true, force: true }).catch(() => {});
    throw new Error("GenOffice konnte die Präsentation nicht öffnen");
  }

  sessions.set(sessionId, {
    dir,
    path,
    fileName: safeName,
    sender,
    lastUsed: Date.now(),
  });
  return { sessionId, open: result };
}

export interface InvokeRequest {
  readonly sessionId: string;
  readonly channel: string;
  readonly args?: readonly unknown[];
}

/**
 * Ein Aufruf des Renderers an das Foliemodell.
 *
 * Antworten sind fast immer der neu gebaute Render-Baum der betroffenen Folie —
 * genau das, was der Renderer im Desktop auch bekäme.
 */
export async function invoke(request: InvokeRequest): Promise<{
  readonly result: unknown;
  readonly events: readonly { channel: string; args: unknown[] }[];
}> {
  ensureRegistered();
  const session = requireSession(request.sessionId);
  if (!channelAllowed(request.channel)) {
    throw new Error(`Kanal nicht freigegeben: ${request.channel}`);
  }
  const result = await invokeChannel(session.sender, request.channel, request.args ?? []);
  return { result, events: drainEvents(session) };
}

/** Ereignisse, die der Hauptprozess von sich aus geschickt hat. */
function drainEvents(session: SessionInfo): { channel: string; args: unknown[] }[] {
  return session.sender.outbox.splice(0, session.sender.outbox.length);
}

export interface SaveResponse {
  readonly ok: boolean;
  readonly base64?: string;
  readonly fileName?: string;
  /** Nach dem Speichern gültige Render-Bäume; der Renderer übernimmt sie. */
  readonly slides?: unknown;
  readonly error?: string;
}

/** Schreibt die geöffnete Präsentation als pptx und gibt die Bytes zurück. */
export async function save(sessionId: string): Promise<SaveResponse> {
  ensureRegistered();
  const session = requireSession(sessionId);
  const result = (await invokeChannel(session.sender, "slides:save", [])) as {
    ok?: boolean;
    error?: string;
    slides?: unknown;
  } | null;

  if (!result?.ok) {
    return { ok: false, error: result?.error ?? "Speichern fehlgeschlagen" };
  }
  const bytes = await readFile(session.path);
  return {
    ok: true,
    base64: bytes.toString("base64"),
    fileName: session.fileName,
    slides: result.slides,
  };
}

export async function close(sessionId: string): Promise<{ ok: true }> {
  await dropSession(sessionId);
  return { ok: true };
}

/** Für Bereitschaftsprüfung und Prüfläufe: läuft das Foliemodell überhaupt? */
export function ping(): { ok: true; channels: number; sessions: number } {
  ensureRegistered();
  return { ok: true, channels: registeredChannels().length, sessions: sessions.size };
}

/** Nur für Prüfläufe: welche Kanäle GenOffice registriert hat. */
export function channels(): string[] {
  ensureRegistered();
  return registeredChannels();
}
