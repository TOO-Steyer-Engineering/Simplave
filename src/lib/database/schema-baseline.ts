import { readFile } from "node:fs/promises";
import path from "node:path";

import { REPO_DATABASE_MIGRATIONS_DIR } from "@/lib/database/paths";

/** App-Schemas, die in die Baseline gehören — nicht auth/storage/Image. */
export const SCHEMA_BASELINE_APP_SCHEMAS = [
  "public",
  "app",
  "core",
  "finance",
  "finance_plus",
  "legal",
  "templates_core",
  "templates_plus",
  "crm",
  "inventory",
  "automation",
  "mail",
  "notes",
  "files",
] as const;

export const SCHEMA_BASELINE_FILENAME_RE = /^\d+_schema_baseline\.sql$/i;

export type SchemaBaselineManifest = {
  baselineVersion: string;
  baselineFilename: string;
  generatedAt: string;
  lastSquashedVersion: string;
  squashedVersions: string[];
};

export type SchemaBaselineInstallDecision =
  | { action: "apply" }
  | { action: "skip_record" }
  | { action: "reject"; message: string };

export function isSchemaBaselineFilename(filename: string): boolean {
  return SCHEMA_BASELINE_FILENAME_RE.test(filename);
}

export function decideSchemaBaselineInstall(options: {
  filename: string;
  appliedVersions: ReadonlySet<string>;
  squashedVersions: ReadonlySet<string>;
}): SchemaBaselineInstallDecision {
  if (!isSchemaBaselineFilename(options.filename)) {
    return { action: "apply" };
  }

  if (options.appliedVersions.size === 0) {
    return { action: "apply" };
  }

  for (const version of options.appliedVersions) {
    if (options.squashedVersions.has(version)) {
      return { action: "skip_record" };
    }
  }

  return {
    action: "reject",
    message:
      "Diese Datenbank hat eine Migrationshistorie, die nicht zur Schema-Baseline passt. " +
      "Bitte zuerst die fehlenden Dateien aus database/migrations_archive/ einspielen " +
      "oder ein Backup wiederherstellen — die Baseline nicht auf einen Teilstand anwenden.",
  };
}

export function baselineManifestPath(migrationsDir = REPO_DATABASE_MIGRATIONS_DIR) {
  return path.join(migrationsDir, "baseline.manifest.json");
}

export async function loadBaselineManifest(
  migrationsDir = REPO_DATABASE_MIGRATIONS_DIR,
): Promise<SchemaBaselineManifest | null> {
  try {
    const raw = await readFile(baselineManifestPath(migrationsDir), "utf8");
    const parsed = JSON.parse(raw) as SchemaBaselineManifest;
    if (!Array.isArray(parsed.squashedVersions)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function squashedVersionsFromManifest(
  manifest: SchemaBaselineManifest | null,
): Set<string> {
  return new Set(manifest?.squashedVersions ?? []);
}
