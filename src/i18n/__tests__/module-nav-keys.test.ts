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
import { AREA_CREATE_ACTIONS, AREA_CREATE_GROUP_LABEL_KEY } from "@/lib/shell/area-create-registry";
import {
  SIMPLAVE_LAUNCHER_EVERYDAY_TILES,
  SIMPLAVE_LAUNCHER_TILES,
  SIMPLAVE_TABLET_RAIL,
} from "@/lib/nav/simplave-hub";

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

/** Alle Modul-/Hub-/ARNI-Keys, die in Navigation und Mobile-Chrome vorkommen. */
export const MODULE_NAV_LABEL_KEYS = [
  "nav.arni.meineArbeit",
  "nav.arni.projekte",
  "nav.arni.unternehmen",
  "nav.arni.uebersicht",
  "nav.arni.aufgaben",
  "nav.arni.email",
  "nav.arni.zeiterfassung",
  "nav.arni.kalender",
  "nav.arni.wiki",
  "nav.arni.dateien",
  "nav.arni.organigram",
  "nav.arni.partner",
  "nav.arni.vertrieb",
  "nav.arni.finanzen",
  "nav.arni.lager",
  "nav.arni.personal",
  "nav.arni.einsatz",
  "nav.arni.einstellungen",
  "nav.arni.crm",
  "nav.arni.mitglieder",
  "nav.arni.projektliste",
  "nav.arni.meilensteine",
  "nav.simplave.modules",
  "nav.simplave.search",
  "nav.simplave.projects",
  "nav.simplave.atlas",
  "nav.simplave.chat",
  "nav.simplave.heute",
  "nav.simplave.leitstand",
  "nav.simplave.everyday",
  "nav.simplave.company",
  "nav.simplave.account",
  "nav.simplave.create",
  "nav.simplave.finance",
  "nav.simplave.hr",
  "nav.simplave.inventory",
  "nav.simplave.ops",
  "nav.simplave.favorites",
  "nav.simplave.week",
  "nav.simplave.needsYou",
  "nav.simplave.today",
  "nav.simplave.todayEmpty",
  "nav.simplave.offline",
  "nav.simplave.offlineHint",
  "nav.simplave.retry",
  "nav.simplave.rail",
  "nav.simplave.launcherKicker",
  "nav.simplave.launcherCancel",
  ...SIMPLAVE_LAUNCHER_EVERYDAY_TILES.flatMap((tile) => [tile.labelKey, tile.noteKey]),
  ...SIMPLAVE_LAUNCHER_TILES.flatMap((tile) => [tile.labelKey, tile.noteKey]),
  ...SIMPLAVE_TABLET_RAIL.map((item) => item.labelKey),
  ...Object.values(AREA_CREATE_GROUP_LABEL_KEY),
  "nav.tasks",
  "nav.mail",
  "nav.mailCalendar",
  "nav.filesHub",
  "nav.notesHub",
  "nav.myPlanning",
  "nav.timeTracking",
  "nav.crm",
  "nav.projects",
  "nav.collections",
  "nav.settings.label",
  "nav.settingsCompany",
  "nav.mobileTabs",
  "nav.mobileHub",
  "nav.simplave.mobileTabFavoriteSet",
  "nav.simplave.mobileTabFavoriteHold",
  "nav.simplave.desktopShortcutMenu",
  "nav.simplave.desktopShortcutSet",
  "nav.tenantId",
  "nav.tenantIdCopied",
  "nav.switchTenant",
  "nav.manageTenants",
  "auth.logout",
  "common.language",
  "common.close",
  "dashboard.aiAssistant.chat.headerSubtitle",
  "dashboard.aiAssistant.chat.emptyGreeting",
  "dashboard.aiAssistant.chat.emptyHint",
  ...AREA_CREATE_ACTIONS.map((action) => action.labelKey),
] as const;

function uniqueKeys(keys: readonly string[]): string[] {
  return [...new Set(keys)];
}

describe("Modul-Navigation i18n", () => {
  const keys = uniqueKeys(MODULE_NAV_LABEL_KEYS);

  it("hat alle Modul-Keys in jeder Sprache (kein Key-Fallback)", () => {
    for (const [locale, messages] of LOCALES) {
      const t = createTranslator(messages);
      for (const key of keys) {
        const label = t(key);
        expect(label, `${locale} missing or untranslated: ${key}`).not.toBe(key);
        expect(label.length, `${locale} empty: ${key}`).toBeGreaterThan(0);
      }
    }
  });
});
