/**
 * Changelog – English
 */

import type { ChangelogEntry } from "../types";

export const CHANGELOG_INDEX_EN: ChangelogEntry[] = [
  {
    version: "0.2.0",
    date: "2026-02-24",
    highlights: [
      "Support documentation and changelog with minimum content",
      "Extended support search including docs index",
      "RBAC normalization: plus.manage, support.internal permissions",
    ],
    breaking_changes: [],
    migration_notes: [
      "Role 'owner' removed from Plus Admin. Use admin, gf or it_admin.",
    ],
  },
  {
    version: "0.1.0",
    date: "2026-02-24",
    highlights: [
      "First stable release",
      "HR Core, Finance Core, Projects Core",
      "Plus add-ons: HR+, Finance+, Projects+, E-Mail+, Templates+, Self-Hosted",
    ],
    breaking_changes: [],
    migration_notes: [],
  },
];
