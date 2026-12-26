/**
 * Changelog – Deutsch
 */

import type { ChangelogEntry } from "../types";

export const CHANGELOG_INDEX_DE: ChangelogEntry[] = [
  {
    version: "0.2.0",
    date: "2026-02-24",
    highlights: [
      "Support-Dokumentation und Changelog mit Mindestinhalt",
      "Erweiterte Support-Suche inkl. Docs-Index",
      "RBAC-Normalisierung: plus.manage, support.internal Permissions",
    ],
    breaking_changes: [],
    migration_notes: [
      "Rolle 'owner' aus Plus-Admin entfernt. Nutzen Sie admin, gf oder it_admin.",
    ],
  },
  {
    version: "0.1.0",
    date: "2026-02-24",
    highlights: [
      "Erste stabile Version",
      "HR Core, Finance Core, Projects Core",
      "Plus Add-ons: HR+, Finance+, Projects+, E-Mail+, Templates+, Self-Hosted",
    ],
    breaking_changes: [],
    migration_notes: [],
  },
];
