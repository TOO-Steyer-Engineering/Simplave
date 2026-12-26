/**
 * Serverseitige Tabellen-Strecke für den GenOffice-Editor.
 *
 * GenOffice Sheets zeigt die Arbeitsmappe im Renderer (Univer), liest und
 * schreibt xlsx aber über einen Rust-Sidecar (calamine zum Lesen, IronCalc zum
 * Rechnen) und über sein Gateway, das die Archiv-Einträge patcht. Im Desktop
 * sitzt beides im Electron-Hauptprozess. Im Browser gibt es keinen — deshalb
 * übernimmt diese Datei dessen Rolle im Simplave-Node-Prozess.
 *
 * Absichtlich nicht in src/ und absichtlich nicht von Next.js typgeprüft:
 * scripts/genoffice/build.mjs bündelt die Datei mit esbuild samt der benötigten
 * GenOffice-Module zu einer eigenständigen .mjs. So bleibt Simplaves
 * Typprüfung von den ~11.000 Zeilen Vendor-Gateway unberührt, und ein
 * Submodul-Wechsel kostet nur einen neuen Bündel-Lauf.
 *
 * Was der Desktop hier zusätzlich tut und wir bewusst weglassen:
 *
 * - Dateidialoge. Wohin gespeichert wird, entscheidet die Simplave-Hülle; wir
 *   geben die fertigen Bytes zurück.
 * - Der sha256-Abgleich gegen die Datei auf der Platte. Er schützt davor, dass
 *   ein anderes Programm die geöffnete Datei überschreibt. Hier liegt die
 *   Arbeitsmappe im Dokumentenspeicher, und die Kopie unter TMP gehört allein
 *   dieser Sitzung — es gibt niemanden, gegen den zu prüfen wäre.
 * - Absturzkopien alle 30 Sekunden. Sie schreiben in Electrons userData; das
 *   Gegenstück im ERP ist die Versionierung des Dokumentenspeichers.
 */

import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { z } from "zod";

import { XlsxSidecarClient } from "../../../vendor/genoffice/apps/sheets/src/main/xlsx-sidecar-client";
import {
  readArchiveEntryText,
  saveWorkbookViaSidecar,
} from "../../../vendor/genoffice/apps/sheets/src/gateway/xlsx-package-io";
import { parsePivotDefinition } from "../../../vendor/genoffice/apps/sheets/src/gateway/xlsx-pivot";
import type {
  CellEdit,
  SheetStructuralOps,
} from "../../../vendor/genoffice/apps/sheets/src/gateway/xlsx-gateway";
import type { SheetEditPlan } from "../../../vendor/genoffice/apps/sheets/src/gateway/xlsx-sheets";
import {
  workbookFileSchema,
  workbookFormulaCellsRequestSchema,
  workbookFormulaCellsResultSchema,
  workbookMediaRequestSchema,
  workbookMediaResultSchema,
  workbookPivotDefinitionSchema,
  workbookPivotRequestSchema,
  workbookRangeRequestSchema,
  workbookRangeResultSchema,
  workbookRecalcRequestSchema,
  workbookRecalcResultSchema,
  workbookSaveRequestSchema,
  type WorkbookSaveRequest,
} from "../../../vendor/genoffice/apps/sheets/src/shared/desktop-api";

/* ------------------------------------------------------------------ Sitzungen */

interface SessionInfo {
  /** Eigener Ordner unter TMP; fällt beim Schließen komplett weg. */
  readonly dir: string;
  /**
   * Die Bytes, die der Sidecar geöffnet hat. Jede Antwort dieser Sitzung —
   * Zellen, Medien, Neuberechnung, Speichern — stammt aus genau dieser Kopie.
   */
  readonly snapshotPath: string;
  /** Univer-Blatt-Kennung → Blattname in der Datei. */
  readonly sheetNames: ReadonlyMap<string, string>;
  readonly fileName: string;
  lastUsed: number;
  /** Zählt die Speichervorgänge, damit jeder ein eigenes Ziel bekommt. */
  saveCount: number;
}

const sessions = new Map<string, SessionInfo>();

/**
 * Bricht die Sitzung nach dieser Zeit ohne Zugriff ab. Ohne Deckel bliebe für
 * jeden geschlossenen Browser-Tab ein Sidecar-Modell und ein TMP-Ordner übrig.
 */
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;

/**
 * Obergrenze gleichzeitiger Arbeitsmappen. Der Sidecar hält jede geöffnete
 * Mappe im Speicher, deshalb ist das eine Speicher- und keine Lizenzgrenze.
 */
const MAX_SESSIONS = 24;

/** Mit Benutzerkennung im Namen — siehe slides-service/entry.ts (EACCES). */
function sessionRoot(): string {
  const user = typeof process.getuid === "function" ? process.getuid() : "shared";
  return join(tmpdir(), `easyerp-genoffice-sheets-${user}`);
}

async function dropSession(sessionId: string): Promise<void> {
  const session = sessions.get(sessionId);
  sessions.delete(sessionId);
  if (!session) return;
  await client().close(sessionId).catch(() => undefined);
  await rm(session.dir, { recursive: true, force: true }).catch(() => undefined);
}

/** Räumt abgelaufene Sitzungen ab; läuft vor jedem Zugriff. */
async function sweep(): Promise<void> {
  const deadline = Date.now() - SESSION_TTL_MS;
  const expired = [...sessions].filter(([, session]) => session.lastUsed < deadline);
  await Promise.all(expired.map(([sessionId]) => dropSession(sessionId)));
}

function requireSession(sessionId: string): SessionInfo {
  const session = sessions.get(sessionId);
  if (!session) {
    // Nach einem Server-Neustart oder Ablauf: der Renderer soll neu öffnen,
    // nicht mit einer leeren Mappe weiterarbeiten.
    throw new Error("Diese Arbeitsmappe ist serverseitig nicht mehr geöffnet.");
  }
  session.lastUsed = Date.now();
  return session;
}

/* --------------------------------------------------------------------- Sidecar */

let sidecar: XlsxSidecarClient | null = null;

/**
 * Pfad zur Rust-Binärdatei. Gesetzt von der Simplave-Seite (siehe
 * src/server/office/genoffice-sheets.ts), damit der Bündel-Lauf keinen
 * absoluten Pfad einbacken muss.
 */
let sidecarPath = process.env.GENOFFICE_SHEETS_SIDECAR ?? "";

export function configure(options: { sidecarPath: string }): void {
  if (options.sidecarPath === sidecarPath) return;
  sidecarPath = options.sidecarPath;
  sidecar?.stop();
  sidecar = null;
}

function client(): XlsxSidecarClient {
  if (!sidecarPath) {
    throw new Error("Kein Pfad zum xlsx-Sidecar gesetzt.");
  }
  if (!sidecar) sidecar = new XlsxSidecarClient(sidecarPath);
  return sidecar;
}

/* ---------------------------------------------------------------------- Öffnen */

/**
 * `path` bleibt bewusst leer. Das Feld ist in GenOffice optional ("Absent for
 * sessions that never touched disk") und speist nur CELL("filename") — ein
 * TMP-Pfad des Servers hat im Browser nichts zu suchen.
 */
async function openSession(bytes: Buffer, fileName: string, locale: string) {
  const dir = join(sessionRoot(), randomUUID());
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const snapshotPath = join(dir, "workbook.xlsx");
  try {
    await writeFile(snapshotPath, bytes);
    const opened = workbookFileSchema
      .omit({ sha256: true, readOnly: true })
      .parse(await client().open(snapshotPath, locale));

    sessions.set(opened.sessionId, {
      dir,
      snapshotPath,
      sheetNames: new Map(opened.sheets.map((sheet) => [sheet.id, sheet.name])),
      fileName,
      lastUsed: Date.now(),
      saveCount: 0,
    });

    return workbookFileSchema.parse({
      ...opened,
      name: fileName,
      // Der Digest beschreibt genau die geöffneten Bytes; der Renderer nutzt
      // ihn, um eine zweite Sitzung auf dieselbe Mappe zu erkennen.
      sha256: sha256Hex(bytes),
      readOnly: false,
    });
  } catch (error) {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    throw error;
  }
}

function sha256Hex(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export async function open(input: {
  bytes: Buffer;
  fileName: string;
  locale?: string;
}): Promise<unknown> {
  await sweep();
  if (sessions.size >= MAX_SESSIONS) {
    // Die am längsten unbenutzte Mappe weicht — sie ist am ehesten ein
    // vergessener Tab.
    const stale = [...sessions].sort((a, b) => a[1].lastUsed - b[1].lastUsed)[0];
    if (stale) await dropSession(stale[0]);
  }
  return openSession(input.bytes, input.fileName, input.locale ?? "en");
}

export async function close(input: { sessionId: string }): Promise<{ closed: true }> {
  await dropSession(input.sessionId);
  return { closed: true };
}

/* ---------------------------------------------------------------------- Lesen */

export async function readRange(input: unknown): Promise<unknown> {
  const request = workbookRangeRequestSchema.parse(input);
  requireSession(request.sessionId);
  return workbookRangeResultSchema.parse(await client().readRange(request));
}

export async function readFormulas(input: unknown): Promise<unknown> {
  const request = workbookFormulaCellsRequestSchema.parse(input);
  requireSession(request.sessionId);
  return workbookFormulaCellsResultSchema.parse(await client().readFormulaCells(request));
}

export async function readMedia(input: unknown): Promise<unknown> {
  const request = workbookMediaRequestSchema.parse(input);
  requireSession(request.sessionId);
  return workbookMediaResultSchema.parse(await client().readMedia(request));
}

export async function readPivot(input: unknown): Promise<unknown> {
  const request = workbookPivotRequestSchema.parse(input);
  const session = requireSession(request.sessionId);
  const [pivotXml, cacheXml] = await Promise.all([
    readArchiveEntryText(client(), session.snapshotPath, request.path),
    readArchiveEntryText(client(), session.snapshotPath, request.cachePath),
  ]);
  return workbookPivotDefinitionSchema.parse(parsePivotDefinition(pivotXml, cacheXml));
}

/* --------------------------------------------------------------- Neuberechnung */

/** Was der Sidecar auf recalc_cells zurückgibt (Blattnamen, nicht -Kennungen). */
const sidecarRecalcResultSchema = z
  .object({
    cells: z.array(
      z
        .object({
          sheet: z.string(),
          row: z.number().int().nonnegative(),
          column: z.number().int().nonnegative(),
          formatted: z.string(),
          number: z.number().optional(),
          isFormula: z.boolean(),
        })
        .strict(),
    ),
    cached: z.boolean().optional(),
  })
  .strict();

export async function recalc(input: unknown): Promise<unknown> {
  const request = workbookRecalcRequestSchema.parse(input);
  const session = requireSession(request.sessionId);

  const fileSheetName = (sheetId: string): string => {
    const name = session.sheetNames.get(sheetId);
    // Blätter, die erst in dieser Sitzung entstanden sind, kennt die Datei
    // nicht — die Neuberechnung muss daran scheitern, nicht raten.
    if (name === undefined) throw new Error(`Unbekanntes Blatt für die Neuberechnung: ${sheetId}`);
    return name;
  };

  const { cells } = sidecarRecalcResultSchema.parse(
    await client().recalcCells({
      path: session.snapshotPath,
      edits: request.edits.map((edit) => ({
        sheet: fileSheetName(edit.sheetId),
        row: edit.row,
        column: edit.column,
        input: edit.input,
      })),
      reads: request.reads.map((read) => ({
        sheet: fileSheetName(read.sheetId),
        range: read.range,
      })),
    }),
  );

  const idsByName = new Map([...session.sheetNames].map(([id, name]) => [name, id]));
  return workbookRecalcResultSchema.parse({
    cells: cells.flatMap((cell) => {
      const sheetId = idsByName.get(cell.sheet);
      if (sheetId === undefined) return [];
      return [
        {
          sheetId,
          row: cell.row,
          column: cell.column,
          formatted: cell.formatted,
          ...(cell.number === undefined ? {} : { number: cell.number }),
          isFormula: cell.isFormula,
        },
      ];
    }),
  });
}

/* ------------------------------------------------------------------ Speichern */

/**
 * Übersetzt die Speicheranfrage des Renderers (Univer-Blattkennungen) in die
 * Blattnamen der Datei und schreibt über das GenOffice-Gateway.
 *
 * Die Abbildung folgt writeWorkbookTo() in
 * vendor/genoffice/apps/sheets/src/main/sheets-main.ts. Sie steckt dort in
 * einer nicht exportierten Funktion einer Datei, die Electron importiert,
 * deshalb liegt sie hier nach. Beim Anheben des Submoduls ist das die eine
 * Stelle, die gegen das neue Release zu prüfen ist.
 */
async function writeWorkbook(session: SessionInfo, request: WorkbookSaveRequest, target: string) {
  const addedSheetNames = new Map<string, string>();
  const duplicateSources = new Map<string, string>();
  const renames: { sheetName: string; newName: string }[] = [];
  const removals: string[] = [];
  const hiddenChanges: { sheetName: string; hidden: boolean }[] = [];
  let orderChanged = false;

  for (const op of request.sheetOps) {
    if (op.kind === "add-sheet") {
      addedSheetNames.set(op.sheetId, op.name);
      continue;
    }
    if (op.kind === "duplicate-sheet") {
      const sourceName = session.sheetNames.get(op.sourceSheetId);
      if (!sourceName) throw new Error(`Unbekannte Vorlage zum Duplizieren: ${op.sourceSheetId}`);
      addedSheetNames.set(op.sheetId, op.name);
      duplicateSources.set(op.sheetId, sourceName);
      continue;
    }
    if (op.kind === "reorder-sheets") {
      orderChanged = true;
      continue;
    }
    const sheetName = addedSheetNames.get(op.sheetId) ?? session.sheetNames.get(op.sheetId);
    if (!sheetName) throw new Error(`Unbekanntes Blatt ${op.sheetId}.`);
    if (op.kind === "rename-sheet") renames.push({ sheetName, newName: op.newName });
    else if (op.kind === "set-sheet-hidden") hiddenChanges.push({ sheetName, hidden: op.hidden });
    else removals.push(sheetName);
  }

  const renameByOriginal = new Map(renames.map((rename) => [rename.sheetName, rename.newName]));
  const resolveSheetName = (sheetId: string): string => {
    const sheetName = addedSheetNames.get(sheetId) ?? session.sheetNames.get(sheetId);
    if (!sheetName) throw new Error(`Unbekanntes Blatt ${sheetId}.`);
    return sheetName;
  };

  let sheetPlan: SheetEditPlan | undefined;
  if (request.sheetOps.length > 0) {
    sheetPlan = {
      renames,
      additions: [...addedSheetNames].map(([sheetId, name]) => ({
        name,
        sourceSheetName: duplicateSources.get(sheetId),
      })),
      removals,
      hiddenChanges,
      orderChanged,
      order: request.sheetOrder.map((sheetId) => {
        const original = resolveSheetName(sheetId);
        return addedSheetNames.has(sheetId)
          ? original
          : (renameByOriginal.get(original) ?? original);
      }),
    };
  }

  const edits: CellEdit[] = request.edits.map((edit) => ({
    sheetName: resolveSheetName(edit.sheetId),
    row: edit.row,
    column: edit.column,
    writeValue: edit.writeValue,
    cell: { value: edit.value, formula: edit.formula },
    style: edit.style,
    rich: edit.rich,
    styleReset: edit.styleReset,
  }));

  const opsBySheet = new Map<string, SheetStructuralOps["ops"][number][]>();
  for (const op of request.structuralOps) {
    const sheetName = resolveSheetName(op.sheetId);
    const sheetOps = opsBySheet.get(sheetName) ?? [];
    if ("range" in op) sheetOps.push({ kind: op.kind, range: op.range });
    else if ("size" in op) sheetOps.push({ kind: op.kind, start: op.start, end: op.end, size: op.size });
    else if ("level" in op) {
      sheetOps.push({
        kind: op.kind,
        start: op.start,
        end: op.end,
        level: op.level,
        ...(op.collapsed === undefined ? {} : { collapsed: op.collapsed }),
      });
    } else if ("hidden" in op) {
      sheetOps.push({ kind: op.kind, start: op.start, end: op.end, hidden: op.hidden });
    } else if ("before" in op) {
      sheetOps.push({ kind: op.kind, index: op.index, count: op.count, before: op.before });
    } else {
      sheetOps.push({ kind: op.kind, index: op.index, count: op.count });
    }
    opsBySheet.set(sheetName, sheetOps);
  }
  const structuralOps: SheetStructuralOps[] = [...opsBySheet].map(([sheetName, ops]) => ({
    sheetName,
    ops,
  }));

  const linksBySheet = new Map<string, { row: number; column: number; target: string | null }[]>();
  for (const link of request.hyperlinkEdits) {
    const sheetName = resolveSheetName(link.sheetId);
    const sheetLinks = linksBySheet.get(sheetName) ?? [];
    sheetLinks.push({ row: link.row, column: link.column, target: link.target });
    linksBySheet.set(sheetName, sheetLinks);
  }

  const formulaValuesBySheet = new Map<
    string,
    { row: number; column: number; value: string | number | boolean | null }[]
  >();
  for (const cell of request.formulaValues) {
    const sheetName = resolveSheetName(cell.sheetId);
    const list = formulaValuesBySheet.get(sheetName) ?? [];
    list.push({ row: cell.row, column: cell.column, value: cell.value });
    formulaValuesBySheet.set(sheetName, list);
  }

  return saveWorkbookViaSidecar({
    client: client(),
    sourcePath: session.snapshotPath,
    targetPath: target,
    edits,
    structuralOps,
    chartEdits: request.chartEdits,
    // Über den paketabsoluten drawingPath adressiert — keine Blattabbildung.
    visualEdits: request.visualEdits,
    sheetPlan,
    filterStates: request.filterStates.map((state) => ({
      sheetName: resolveSheetName(state.sheetId),
      filter: state.filter,
      hiddenRows: state.hiddenRows,
      visibilityRange: state.visibilityRange,
    })),
    hyperlinkEdits: [...linksBySheet].map(([sheetName, links]) => ({ sheetName, edits: links })),
    cfStates: request.cfStates.map((state) => ({
      sheetName: resolveSheetName(state.sheetId),
      rules: state.rules,
    })),
    dvStates: request.dvStates.map((state) => ({
      sheetName: resolveSheetName(state.sheetId),
      rules: state.rules,
    })),
    sheetProtections: request.sheetProtections.map((state) => ({
      sheetName: resolveSheetName(state.sheetId),
      protected: state.protected,
    })),
    definedNamesState: request.definedNamesState,
    themeState: request.themeState,
    workbookProtectionState: request.workbookProtectionState,
    protectedRangeStates: request.protectedRangeStates.map((state) => ({
      sheetName: resolveSheetName(state.sheetId),
      ranges: state.ranges,
    })),
    visualAdditions: request.visualAdditions.map((addition) => ({
      sheetName: resolveSheetName(addition.sheetId),
      anchor: addition.anchor,
      chart: addition.chart,
      shape: addition.shape,
      image: addition.image,
    })),
    pageSetupStates: request.pageSetupStates.map(({ sheetId, ...state }) => ({
      sheetName: resolveSheetName(sheetId),
      ...state,
    })),
    noteStates: request.noteStates.map(({ sheetId, notes }) => ({
      sheetName: resolveSheetName(sheetId),
      notes,
    })),
    tableAdditions: request.tableAdditions.map((table) => ({
      sheetName: resolveSheetName(table.sheetId),
      area: table.area,
      name: table.name,
      columnNames: table.columnNames,
      style: table.style,
      bandedRows: table.bandedRows,
    })),
    pivotAdditions: request.pivotAdditions.map((pivot) => ({
      sheetName: resolveSheetName(pivot.sheetId),
      sourceSheetName: resolveSheetName(pivot.sourceSheetId),
      sourceArea: pivot.sourceArea,
      location: pivot.location,
      name: pivot.name,
      fieldNames: pivot.fieldNames,
      rowFieldIndices: pivot.rowFieldIndices,
      columnFieldIndex: pivot.columnFieldIndex,
      pageFieldIndices: pivot.pageFieldIndices,
      rowItems: pivot.rowItems,
      rowLevelItems: pivot.rowLevelItems,
      rowLines: pivot.rowLines,
      columnItems: pivot.columnItems,
      columnFieldIndices: pivot.columnFieldIndices,
      colLevelItems: pivot.colLevelItems,
      colLines: pivot.colLines,
      groupings: pivot.groupings,
      filters: pivot.filters,
      rowHiddenItems: pivot.rowHiddenItems,
      colHiddenItems: pivot.colHiddenItems,
      values: pivot.values,
    })),
    sparklineAdditions: request.sparklineAdditions.map(({ sheetId, ...group }) => ({
      sheetName: resolveSheetName(sheetId),
      ...group,
    })),
    formulaValues: [...formulaValuesBySheet].map(([sheetName, cells]) => ({ sheetName, cells })),
    pivotCacheRefreshPaths: request.pivotCacheRefreshPaths,
    pivotRefreshUpdates: request.pivotRefreshUpdates.map((update) => ({
      cachePath: update.cachePath,
      sheetName: resolveSheetName(update.sheetId),
      newOutputRef: update.newOutputRef,
      ...(update.relayout === undefined
        ? {}
        : {
            relayout: (({ sheetId: _sheetId, sourceSheetId, ...rest }) => ({
              ...rest,
              sourceSheetName: resolveSheetName(sourceSheetId),
            }))(update.relayout),
          }),
    })),
  });
}

/**
 * Speichert und gibt die fertigen Bytes zurück. Wohin sie gehören, entscheidet
 * die Simplave-Hülle — dieser Dienst kennt den Dokumentenspeicher nicht.
 *
 * Danach läuft derselbe Sitzungstausch wie im Desktop: die alte Sitzung
 * streamt noch die Bytes von vor dem Speichern, deshalb ersetzt eine frische
 * Sitzung über der gespeicherten Datei sie.
 */
export async function save(input: {
  sessionId: string;
  request: unknown;
  fileName?: string;
  locale?: string;
}): Promise<{ canceled: false; file: unknown; touchedEntries: readonly string[]; base64: string }> {
  const request = workbookSaveRequestSchema.parse(input.request);
  const session = requireSession(input.sessionId);

  session.saveCount += 1;
  const target = join(session.dir, `saved-${session.saveCount}.xlsx`);

  const mutation = await writeWorkbook(session, request, target);
  const saved = await readFile(target);

  await dropSession(input.sessionId);
  const file = await openSession(saved, input.fileName ?? session.fileName, input.locale ?? "en");

  return {
    canceled: false,
    file,
    touchedEntries: mutation.touchedEntries,
    base64: saved.toString("base64"),
  };
}

/** Für die Bereitschaftsprüfung der Simplave-Seite. */
export async function ping(): Promise<{ ok: true; sessions: number }> {
  // archive_manifest auf einen fehlenden Pfad beweist, dass der Prozess läuft
  // und das Protokoll passt, ohne eine Mappe anzufassen.
  await client()
    .archiveManifest(join(sessionRoot(), "__ping__.xlsx"))
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      // Eine Antwort des Sidecars ist das Ziel; "Datei fehlt" ist eine.
      if (!/No such file|not found|io_error/i.test(message)) throw error;
    });
  return { ok: true, sessions: sessions.size };
}
