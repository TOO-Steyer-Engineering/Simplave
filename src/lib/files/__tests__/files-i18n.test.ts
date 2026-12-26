/**
 * Die Schluessel der Dateiablage entstehen zum Teil erst zur Laufzeit:
 * `filesErrorMessage` baut `files.errors.<code>` aus einer Zeichenkette
 * zusammen. Der Prueflauf `scripts/i18n_audit_all_keys.py` liest nur woertliche
 * `t("...")`-Aufrufe und laesst genau diese Form aus -- ein fehlender Fehlercode
 * fiele also erst der Person auf, die den Fehler sieht, und zeigte ihr dann
 * `files.errors.quota_exceeded` statt eines Satzes.
 *
 * Deshalb wird hier gegen die Liste im Code geprueft, nicht gegen eine
 * abgeschriebene Aufzaehlung: waechst `FILES_KNOWN_ERROR_CODES`, waechst diese
 * Pruefung mit. Geprueft werden alle acht Sprachen, denn eine Meldung, die nur
 * auf Deutsch da ist, ist fuer die uebrigen sieben keine Meldung.
 */
import { describe, expect, it } from "vitest";

// Durchgehend mit `Messages`-Suffix: das italienische Modul hiesse sonst `it`
// und verdeckte den Testfall-Aufruf von Vitest.
import deMessages from "@/i18n/messages/de";
import enMessages from "@/i18n/messages/en";
import esMessages from "@/i18n/messages/es";
import frMessages from "@/i18n/messages/fr";
import itMessages from "@/i18n/messages/it";
import nlMessages from "@/i18n/messages/nl";
import plMessages from "@/i18n/messages/pl";
import ruMessages from "@/i18n/messages/ru";
import { createTranslator, type Messages } from "@/i18n/server";

import { FILES_KNOWN_ERROR_CODES, filesErrorMessage } from "../error-messages";

const LOCALES: ReadonlyArray<readonly [string, Messages]> = [
  ["de", deMessages as Messages],
  ["en", enMessages as Messages],
  ["es", esMessages as Messages],
  ["fr", frMessages as Messages],
  ["it", itMessages as Messages],
  ["nl", nlMessages as Messages],
  ["pl", plMessages as Messages],
  ["ru", ruMessages as Messages],
];

/** Alle Blattpfade unter einem Ast, damit sich zwei Sprachen vergleichen lassen. */
function leafPaths(node: unknown, prefix = ""): string[] {
  if (typeof node !== "object" || node === null) return [prefix];
  return Object.entries(node as Record<string, unknown>).flatMap(([key, value]) =>
    leafPaths(value, prefix === "" ? key : `${prefix}.${key}`),
  );
}

function branchOf(messages: Messages, path: string): unknown {
  return path.split(".").reduce<unknown>(
    (node, key) =>
      typeof node === "object" && node !== null
        ? (node as Record<string, unknown>)[key]
        : undefined,
    messages,
  );
}

/** Der Uebersetzer liefert den Schluessel zurueck, wenn es keinen Text gibt. */
function unresolved(keys: readonly string[]): string[] {
  const missing: string[] = [];
  for (const [locale, messages] of LOCALES) {
    const t = createTranslator(messages);
    for (const key of keys) {
      if (t(key) === key) missing.push(`${locale}: ${key}`);
    }
  }
  return missing;
}

describe("i18n-Zweig der Dateiablage", () => {
  it("jeder bekannte Fehlercode hat in allen acht Sprachen eine Meldung", () => {
    const keys = [...FILES_KNOWN_ERROR_CODES].map((code) => `files.errors.${code}`);
    // 17 bekannte Codes zur Zeit dieses Tests -- die Zahl hier steht nur, damit
    // ein versehentlich geleertes Set nicht als bestandene Pruefung durchgeht.
    expect(keys.length).toBeGreaterThanOrEqual(17);
    expect(unresolved(keys)).toEqual([]);
  });

  it("der Sammelfall `unknown` hat ebenfalls eine Meldung", () => {
    // Er steht bewusst nicht in FILES_KNOWN_ERROR_CODES: er ist das Ziel jedes
    // unbekannten Codes und wuerde sich sonst selbst als bekannt ausweisen.
    expect(FILES_KNOWN_ERROR_CODES.has("unknown")).toBe(false);
    expect(unresolved(["files.errors.unknown"])).toEqual([]);
    expect(filesErrorMessage(createTranslator(deMessages as Messages), "gibt-es-nicht")).not.toBe(
      "files.errors.unknown",
    );
  });

  it("die Bereichsnamen und die Vorgangsliste haben in allen acht Sprachen einen Text", () => {
    // `spaces/route.ts` beschriftet die Bereiche aus diesem Zweig: der Name des
    // Unternehmens-Space traegt in oCIS die Mandanten-Kennung und darf nicht in
    // die Oberflaeche.
    expect(
      unresolved([
        "files.spaces.personal",
        "files.spaces.company",
        "files.spaces.cases",
        "files.spaces.shared",
        "files.spaces.outgoing",
        "files.cases.empty",
        "files.cases.columns.kind",
        "files.cases.columns.number",
        "files.cases.columns.title",
        "files.cases.kinds.offer",
        "files.cases.kinds.order",
        "files.cases.kinds.invoice",
        "files.cases.kinds.expense_receipt",
        "files.openInFiles",
        "files.explorerHome",
        "files.folderItemCount",
        "files.sharesList.space",
        "files.sharesList.with",
        "files.sharesList.open",
        "files.sharesList.empty",
        "files.share.unknownPerson",
      ]),
    ).toEqual([]);
  });

  it("Navigation und Modulschalter sind in allen acht Sprachen beschriftet", () => {
    expect(
      unresolved([
        "nav.files",
        "nav.filesHub",
        "files.title",
        "files.subtitle",
        "settings.filesModule.title",
        "settings.filesModule.subtitle",
        "settings.filesModule.fieldModuleEnabled",
        "settings.dataHostingStatus.ocis.title",
        "settings.dataHostingStatus.ocis.description",
        "settings.dataHostingStatus.ocis.details.reachable",
      ]),
    ).toEqual([]);
  });

  it("die sieben uebrigen Sprachen tragen genau dieselben Schluessel wie de", () => {
    // Faengt, was die Einzelabfragen oben nicht faengt: einen Tippfehler in
    // einem Schluesselnamen einer einzelnen Sprache. Der Text dort waere
    // vorhanden, aber unter einem Namen, den niemand nachfragt.
    for (const branch of ["files", "settings.filesModule", "settings.dataHostingStatus.ocis"]) {
      const expected = leafPaths(branchOf(deMessages as Messages, branch)).sort();
      expect(expected.length).toBeGreaterThan(0);
      for (const [locale, messages] of LOCALES.slice(1)) {
        expect(leafPaths(branchOf(messages, branch)).sort(), `${locale}: ${branch}`).toEqual(
          expected,
        );
      }
    }
  });
});
