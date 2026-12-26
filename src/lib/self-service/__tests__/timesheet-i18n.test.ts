import { describe, expect, it } from "vitest";
import de from "@/i18n/messages/de";
import en from "@/i18n/messages/en";
import es from "@/i18n/messages/es";
import fr from "@/i18n/messages/fr";
import itMessages from "@/i18n/messages/it";
import nl from "@/i18n/messages/nl";
import pl from "@/i18n/messages/pl";
import ru from "@/i18n/messages/ru";

const keys = [
  "monthListTitle",
  "customerFilter",
  "customerAll",
  "internalCustomer",
  "addRow",
  "emptyMonth",
  "exportPdf",
  "sign",
  "signNeedCustomer",
  "signNeedScope",
  "scopeLabel",
  "scopeCustomer",
  "scopeMonth",
  "uploadPaper",
  "uploadPaperTitle",
  "methodDigital",
  "methodPaper",
  "mirrorWarning",
  "dirtyHint",
] as const;

const openLinesKeys = ["title", "hint", "reasonRunning", "reasonInternal"] as const;

describe("selfService.timesheet i18n", () => {
  it.each([de, en, es, fr, itMessages, nl, pl, ru])("hat die Pflichtkeys", (messages) => {
    const block = (messages as { selfService: { timesheet: Record<string, string> } }).selfService.timesheet;
    for (const key of keys) {
      expect(typeof block[key]).toBe("string");
      expect(block[key].length).toBeGreaterThan(0);
    }
  });

  it.each([de, en, es, fr, itMessages, nl, pl, ru])("hat Keys für offene Zeiten", (messages) => {
    const openLines = (
      messages as {
        selfService: { timesheet: { openLines: Record<string, string> } };
      }
    ).selfService.timesheet.openLines;
    for (const key of openLinesKeys) {
      expect(typeof openLines[key]).toBe("string");
      expect(openLines[key].length).toBeGreaterThan(0);
    }
  });
});
