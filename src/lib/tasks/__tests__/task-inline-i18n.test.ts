import { describe, expect, it } from "vitest";

import deMessages from "@/i18n/messages/de";
import enMessages from "@/i18n/messages/en";
import esMessages from "@/i18n/messages/es";
import frMessages from "@/i18n/messages/fr";
import itMessages from "@/i18n/messages/it";
import nlMessages from "@/i18n/messages/nl";
import plMessages from "@/i18n/messages/pl";
import ruMessages from "@/i18n/messages/ru";
import { createTranslator, type Messages } from "@/i18n/server";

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

const INLINE_KEYS = [
  "dashboard.tasks.view.calendar",
  "dashboard.tasks.table.tags",
  "dashboard.tasks.table.files",
  "dashboard.tasks.filesCount",
  "dashboard.tasks.loadMore",
  "dashboard.tasks.hasMore",
  "dashboard.tasks.pickFromFiles",
  "dashboard.tasks.pickProjectDocument",
  "dashboard.tasks.unlinkFile",
  "dashboard.tasks.removeTag",
  "dashboard.tasks.calendarWithoutDue",
  "dashboard.tasks.form.startDate",
  "dashboard.tasks.errors.tagTooLong",
  "dashboard.tasks.errors.tagLimit",
  "dashboard.tasks.errors.fileLinkLimit",
  "dashboard.tasks.errors.folderNotAllowed",
] as const;

describe("task inline-cell i18n", () => {
  it("liefert in jeder Sprache übersetzte Strings, nicht den Key", () => {
    for (const [locale, messages] of LOCALES) {
      const t = createTranslator(messages);
      for (const key of INLINE_KEYS) {
        expect(t(key), `${locale} ${key}`).not.toBe(key);
      }
    }
  });

  it("vereinheitlicht DE-Aufgabenlabels", () => {
    const t = createTranslator(deMessages as Messages);
    expect(t("dashboard.tasks.assignee")).toBe("Zugewiesen");
    expect(t("dashboard.tasks.due")).toBe("Fällig");
    expect(t("dashboard.tasks.form.startDate")).toBe("Beginn");
    expect(t("dashboard.tasks.form.dueDate")).toBe("Fällig");
    expect(t("dashboard.tasks.form.assignee")).toBe("Zugewiesen");
    expect(t("dashboard.tasks.form.description")).toBe("Beschreibung");
  });

  it("behält dashboard.tasks.errors.generic", () => {
    for (const [locale, messages] of LOCALES) {
      const t = createTranslator(messages);
      expect(t("dashboard.tasks.errors.generic"), locale).not.toBe(
        "dashboard.tasks.errors.generic",
      );
    }
  });
});
