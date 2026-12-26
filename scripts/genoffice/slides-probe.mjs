#!/usr/bin/env node
/**
 * Prüft die serverseitige Folien-Strecke von Anfang bis Ende — ohne Browser.
 *
 * Der Weg vom Renderer bis in die pptx besteht aus vier Teilen: Attrappe statt
 * Electron, GenOffices Foliemodell, Sitzungsverwaltung, Kanalfreigabe. Dieser
 * Lauf geht ihn mit einer echten Datei ab: öffnen, Text ändern, Folie anfügen,
 * rückgängig, speichern — und die gespeicherten Bytes erneut öffnen, um zu sehen,
 * ob die Änderung wirklich in der Datei steht.
 *
 *   npm run office:probe:slides
 *
 * Braucht nur `npm run office:build` (oder `--services-only`), keine laufende
 * Arbeitsumgebung. Auf einem Produktionsserver ist das der Nachweis, dass das
 * Bündel dort auch trägt.
 */
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const bundle = join(repoRoot, ".genoffice", "slides-service.mjs");

if (!existsSync(bundle)) {
  console.error("Der Folien-Dienst fehlt — erst `npm run office:build` laufen lassen.");
  process.exit(1);
}

/**
 * Vorlage: die Testdatei von GenOffice, wenn das Submodul da ist (fünf Folien mit
 * Text), sonst die leere Präsentation, die EasyERP für neue Dateien anlegt.
 */
const fixture = join(
  repoRoot, "vendor", "genoffice", "packages", "pptx-engine", "tests", "fixtures",
  "01_standard_business.pptx",
);
const file = process.argv[2] ?? (existsSync(fixture) ? fixture : null);
if (process.argv[2] && !existsSync(process.argv[2])) {
  console.error(`Keine Vorlage gefunden: ${process.argv[2]}`);
  process.exit(1);
}

const service = await import(`file://${bundle}`);

/** Ersten bearbeitbaren Textrahmen einer Folie finden. */
function findText(slide) {
  const stack = [...(slide?.nodes ?? [])];
  while (stack.length) {
    const node = stack.shift();
    if (node?.text?.lines?.length && !node.decoration) return node;
    stack.push(...(node?.children ?? []));
  }
  return null;
}

/**
 * Der Render-Baum liefert bereits umbrochene Zeilen: ein schmaler Rahmen teilt
 * „Prüflauf 2026-…" in zwei Zeilen, das Leerzeichen am Umbruch fällt weg.
 * Deshalb Zeilen mit Leerzeichen verbinden und beim Vergleich normalisieren.
 */
function plainText(node) {
  return (node?.text?.lines ?? [])
    .map((line) => (line.runs ?? []).map((run) => run.text).join(""))
    .join(" ");
}

function sameText(left, right) {
  const tidy = (value) => value.replace(/\s+/g, " ").trim();
  return tidy(left) === tidy(right);
}

const results = [];
function check(label, ok, detail) {
  results.push({ label, ok, detail });
  console.log(`${ok ? "OK  " : "FEHL"} ${label}${detail ? ` — ${detail}` : ""}`);
}

const status = service.ping();
check("Foliemodell geladen", status.ok && status.channels > 100, `${status.channels} Kanäle`);

// Ohne Submodul — also auf jedem Produktionsserver — nimmt der Lauf die leere
// Präsentation, die EasyERP für neue Dateien anlegt. Sie hat eine Folie mit
// leerem Titel: die Textprüfungen fallen dann aus, öffnen, anfügen, rückgängig
// und speichern bleiben aber prüfbar.
const bytes = file
  ? await readFile(file)
  : await import("../../src/lib/office/blank-files")
      .then((module) => module.createBlankSlides())
      .then((blank) => Buffer.from(new Uint8Array(blank.bytes)));
console.log(`Vorlage: ${file ?? "leere Präsentation aus EasyERP"}`);

const { sessionId, open } = await service.open({
  fileName: "Prüflauf.pptx",
  base64: bytes.toString("base64"),
});
const slideCount = open?.slides?.length ?? 0;
check("Präsentation geöffnet", slideCount > 0, `${slideCount} Folien, ${Math.round(bytes.length / 1024)} KB`);

const target = findText(open.slides[0]);
const before = plainText(target);
check("Text im Render-Baum", Boolean(target), target ? `„${before.slice(0, 40)}"` : "kein Textrahmen");

const marker = `Prüflauf ${new Date().toISOString().slice(0, 16)}`;
if (target) {
  const { result } = await service.invoke({
    sessionId,
    channel: "slides:edit-text",
    args: [
      { slideIndex: 0, sourceId: target.sourceId, paragraphs: [{ runs: [{ text: marker }] }] },
    ],
  });
  check("Text geändert", sameText(plainText(findText(result)), marker), marker);
}

const added = await service.invoke({
  sessionId,
  channel: "slides:add-blank-slide",
  args: [{ sourceIndex: 0, fitWidthPx: 1280 }],
});
const grown = added.result?.slides?.length ?? 0;
check("Folie angefügt", grown === slideCount + 1, `${slideCount} → ${grown}`);

const undone = await service.invoke({ sessionId, channel: "slides:undo", args: [] });
check(
  "Rückgängig",
  Array.isArray(undone.result) && undone.result.length === slideCount,
  `${undone.result?.length ?? 0} Folien`,
);

const saved = await service.save(sessionId);
check("Gespeichert", saved.ok === true, saved.ok ? `${Math.round((saved.base64.length * 0.75) / 1024)} KB` : saved.error);

if (saved.ok && target) {
  const round = await service.open({ fileName: "Runde2.pptx", base64: saved.base64 });
  const text = plainText(findText(round.open.slides[0]));
  check("Änderung steht in der Datei", sameText(text, marker), `„${text.slice(0, 40)}"`);
  await service.close(round.sessionId);
}

// Ein Kanal, der Pfade von der Platte liest, darf nicht durchkommen.
const denied = await service
  .invoke({ sessionId, channel: "slides:files-read", args: ["/etc/passwd", 0, 100] })
  .then(() => null)
  .catch((error) => error.message);
check("Dateizugriff abgewiesen", Boolean(denied), denied ?? "durchgelassen");

await service.close(sessionId);

const failed = results.filter((entry) => !entry.ok).length;
console.log(
  failed === 0
    ? "\nDie Folien-Strecke trägt: öffnen, bearbeiten, speichern."
    : `\n${failed} Prüfung(en) fehlgeschlagen.`,
);
process.exit(failed === 0 ? 0 : 1);
