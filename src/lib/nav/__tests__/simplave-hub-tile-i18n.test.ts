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
import { Routes } from "@/lib/routes";
import { resolveSimplaveHubTileLabelKey } from "@/lib/nav/simplave-hub";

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

const HUB_CHROME_LABEL_KEYS = [
  "nav.simplave.everyday",
  "nav.simplave.company",
  "nav.simplave.account",
  "nav.simplave.modules",
  "nav.simplave.search",
  "nav.simplave.create",
  "nav.simplave.projects",
  "nav.simplave.atlas",
  "nav.mobileTabs",
  "nav.mobileHub",
] as const;

const HUB_TILE_HREFS = [
  Routes.heute,
  Routes.dashboard,
  "#chat",
  Routes.tasks.root,
  Routes.mail.root,
  Routes.mail.calendar,
  Routes.selfService.timetracking,
  Routes.files.root,
  Routes.notes.root,
  Routes.finance.sales,
  Routes.finance.root,
  Routes.inventory.root,
  Routes.hr.root,
  Routes.planning.root,
  Routes.finance.partners,
] as const;

describe("Simplave hub tile i18n", () => {
  it("liefert für jede Hub-Kachel einen Übersetzungs-Key", () => {
    for (const href of HUB_TILE_HREFS) {
      expect(resolveSimplaveHubTileLabelKey(href), href).not.toBeNull();
    }
  });

  it("übersetzt Hub-Chrome-Labels in jeder Sprache", () => {
    for (const [locale, messages] of LOCALES) {
      const t = createTranslator(messages);
      for (const key of HUB_CHROME_LABEL_KEYS) {
        const label = t(key);
        expect(label, `${locale} ${key}`).not.toBe(key);
        expect(label.length, `${locale} ${key}`).toBeGreaterThan(0);
      }
    }
  });

  it("liefert für EN andere Hub-Sektionstitel als DE", () => {
    const de = createTranslator(deMessages as Messages);
    const en = createTranslator(enMessages as Messages);
    expect(de("nav.simplave.everyday")).toBe("Alltag");
    expect(en("nav.simplave.everyday")).toBe("Everyday");
    expect(de("nav.simplave.company")).toBe("Unternehmen");
    expect(en("nav.simplave.company")).toBe("Company");
    expect(de("nav.simplave.create")).toBe("Neu");
    expect(en("nav.simplave.create")).toBe("New");
  });

  it("übersetzt Hub-Kachel-Keys in jeder Sprache", () => {
    for (const [locale, messages] of LOCALES) {
      const t = createTranslator(messages);
      for (const href of HUB_TILE_HREFS) {
        const key = resolveSimplaveHubTileLabelKey(href);
        expect(key, `${locale} ${href}`).not.toBeNull();
        const label = t(key!);
        expect(label, `${locale} ${key}`).not.toBe(key);
        expect(label.length, `${locale} ${key}`).toBeGreaterThan(0);
      }
    }
  });
});
