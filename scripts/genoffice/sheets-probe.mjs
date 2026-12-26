#!/usr/bin/env node
/**
 * Prüft die serverseitige Tabellen-Strecke gegen eine echte Arbeitsmappe:
 * öffnen, Zellen lesen, mit IronCalc rechnen, speichern und das Ergebnis
 * wieder einlesen.
 *
 * Gedacht als Wache gegen Vendor-Drift. Die Speicher-Abbildung in
 * scripts/genoffice/sheets-service/entry.ts bildet writeWorkbookTo() aus
 * GenOffices sheets-main.ts nach; hebt man das Submodul an und ändert sich dort
 * eine Anfrageform, schlägt dieser Lauf fehl statt erst der Nutzer.
 *
 *   npm run office:probe:sheets
 */

import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import * as XLSX from "xlsx";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "..", "..");
const serverRoot = join(repoRoot, ".genoffice");
const bundlePath = join(serverRoot, "sheets-service.mjs");
/** Dieselbe Reihenfolge wie in src/lib/office/genoffice-sheets.server.ts. */
const sidecarPath = [
  join(serverRoot, `xlsx-sidecar-${process.platform}-${process.arch}`),
  join(serverRoot, "xlsx-sidecar"),
].find((candidate) => existsSync(candidate));

let failures = 0;

function check(label, condition, detail) {
  if (condition) {
    console.log(`  ✓ ${label}`);
    return;
  }
  failures += 1;
  console.error(`  ✗ ${label}${detail === undefined ? "" : ` — ${detail}`}`);
}

/** Arbeitsmappe mit einem Wert und einer davon abhängigen Formel. */
function buildWorkbook() {
  const sheet = XLSX.utils.aoa_to_sheet([
    ["Menge", "Doppelt"],
    [21, { t: "n", f: "A2*2", v: 42 }],
  ]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Kalkulation");
  return Buffer.from(XLSX.write(book, { type: "buffer", bookType: "xlsx" }));
}

/** Vollständige Speicheranfrage; das Schema ist strikt, alle Listen müssen da sein. */
function saveRequest(sessionId, edits) {
  return {
    sessionId,
    mode: "save",
    edits,
    structuralOps: [],
    chartEdits: [],
    visualEdits: [],
    visualAdditions: [],
    tableAdditions: [],
    pivotAdditions: [],
    sheetOps: [],
    sheetOrder: [],
    filterStates: [],
    hyperlinkEdits: [],
    cfStates: [],
    dvStates: [],
    pageSetupStates: [],
    noteStates: [],
    formulaValues: [],
    pivotCacheRefreshPaths: [],
    pivotRefreshUpdates: [],
    sheetProtections: [],
    sparklineAdditions: [],
    definedNamesState: null,
    themeState: null,
    workbookProtectionState: null,
    protectedRangeStates: [],
  };
}

function cellAt(cells, row, column) {
  return cells.find((cell) => cell.row === row && cell.column === column);
}

async function main() {
  if (!existsSync(bundlePath) || sidecarPath === undefined) {
    console.error(
      "\n✗ .genoffice/ ist unvollständig — erst bauen:\n" +
        "  npm run office:build\n",
    );
    process.exit(1);
  }

  const service = await import(`file://${bundlePath}`);
  service.configure({ sidecarPath });

  const workDir = await mkdtemp(join(tmpdir(), "easyerp-sheets-probe-"));
  try {
    const bytes = buildWorkbook();
    await writeFile(join(workDir, "fixture.xlsx"), bytes);

    console.log("\nÖffnen");
    const file = await service.open({ bytes, fileName: "Kalkulation.xlsx", locale: "de" });
    check("Sitzung angelegt", typeof file.sessionId === "string" && file.sessionId.length > 0);
    check("Blatt erkannt", file.sheets[0]?.name === "Kalkulation", file.sheets[0]?.name);
    check("kein Serverpfad im Ergebnis", file.path === undefined, file.path);
    const sheetId = file.sheets[0].id;

    console.log("\nZellen lesen");
    const range = await service.readRange({
      sessionId: file.sessionId,
      sheetId,
      range: { startRow: 0, endRow: 1, startColumn: 0, endColumn: 1 },
    });
    check("Kopfzeile gelesen", cellAt(range.cells, 0, 0)?.value === "Menge");
    check("Wert gelesen", cellAt(range.cells, 1, 0)?.value === 21);
    // Der Sidecar liefert Formeln mit führendem "=", SheetJS speichert sie ohne.
    check("Formel gelesen", cellAt(range.cells, 1, 1)?.formula === "=A2*2", cellAt(range.cells, 1, 1)?.formula);

    console.log("\nFormeln des Blattes");
    const formulas = await service.readFormulas({ sessionId: file.sessionId, sheetId });
    check("Formelzelle gefunden", formulas.cells.length === 1, `${formulas.cells.length} Zellen`);

    console.log("\nRechnen (IronCalc)");
    const recalculated = await service.recalc({
      sessionId: file.sessionId,
      edits: [{ sheetId, row: 1, column: 0, input: "50" }],
      reads: [{ sheetId, range: { startRow: 1, endRow: 1, startColumn: 1, endColumn: 1 } }],
    });
    const computed = cellAt(recalculated.cells, 1, 1);
    check("Formel neu gerechnet: 50 * 2 = 100", computed?.number === 100, computed?.formatted);

    console.log("\nSpeichern");
    const saved = await service.save({
      sessionId: file.sessionId,
      fileName: "Kalkulation.xlsx",
      locale: "de",
      request: saveRequest(file.sessionId, [
        { sheetId, row: 1, column: 0, writeValue: true, value: 50 },
      ]),
    });
    check("nicht abgebrochen", saved.canceled === false);
    check("Bytes zurückgegeben", typeof saved.base64 === "string" && saved.base64.length > 0);
    check(
      "nur die Blatt-Datei angefasst",
      saved.touchedEntries.some((entry) => entry.includes("worksheets")),
      saved.touchedEntries.join(", "),
    );

    console.log("\nGespeicherte Mappe wieder einlesen");
    const savedBytes = Buffer.from(saved.base64, "base64");
    const reread = XLSX.read(savedBytes, { type: "buffer" });
    const sheet = reread.Sheets[reread.SheetNames[0]];
    check("Wert steht in der Datei", sheet.A2?.v === 50, String(sheet.A2?.v));
    check("Formel überlebt das Speichern", sheet.B2?.f === "A2*2", sheet.B2?.f);

    // Die neue Sitzung nach dem Tausch muss lesbar sein.
    const swapped = saved.file;
    const after = await service.readRange({
      sessionId: swapped.sessionId,
      sheetId: swapped.sheets[0].id,
      range: { startRow: 1, endRow: 1, startColumn: 0, endColumn: 0 },
    });
    check("Sitzungstausch trägt", cellAt(after.cells, 1, 0)?.value === 50);

    await service.close({ sessionId: swapped.sessionId });
    check("Sitzung geschlossen", (await service.ping()).sessions === 0);
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }

  if (failures > 0) {
    console.error(`\n✗ ${failures} Prüfung(en) fehlgeschlagen.\n`);
    process.exit(1);
  }
  console.log("\n✓ Tabellen-Strecke trägt: öffnen, lesen, rechnen, speichern.\n");
  // Der Sidecar läuft als Kindprozess weiter und hält sonst die Ereignisschleife.
  process.exit(0);
}

await main();
