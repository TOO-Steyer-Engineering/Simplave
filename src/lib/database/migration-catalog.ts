import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { REPO_DATABASE_MIGRATIONS_DIR } from "@/lib/database/paths";

/**
 * Liest SQL-Migrationen aus database/migrations/ (ERP-Schema).
 * @see database/README.md
 */

export type LocalDatabaseMigrationInventory = {
  version: string;
  name: string;
  filename: string;
  filePath: string;
};

export type LocalDatabaseMigration = LocalDatabaseMigrationInventory & {
  sql: string;
};

const SUPABASE_MIGRATIONS_DIR = REPO_DATABASE_MIGRATIONS_DIR;

function parseMigrationFilename(filename: string): LocalDatabaseMigrationInventory | null {
  const match = /^(\d+)_([^.]+)\.sql$/i.exec(filename);
  if (!match) return null;

  return {
    version: match[1],
    name: match[2],
    filename,
    filePath: path.join(SUPABASE_MIGRATIONS_DIR, filename),
  };
}

let migrationInventoryCache: LocalDatabaseMigrationInventory[] | null = null;

export async function getLocalDatabaseMigrationInventory() {
  if (migrationInventoryCache) return migrationInventoryCache;

  const files = await readdir(SUPABASE_MIGRATIONS_DIR, { withFileTypes: true });

  migrationInventoryCache = files
    .filter((entry) => entry.isFile())
    .map((entry) => parseMigrationFilename(entry.name))
    .filter((entry): entry is LocalDatabaseMigrationInventory => entry !== null)
    .sort((left, right) => left.version.localeCompare(right.version));

  return migrationInventoryCache;
}

export async function loadLocalDatabaseMigrations() {
  const inventory = await getLocalDatabaseMigrationInventory();

  return Promise.all(
    inventory.map(async (entry) => ({
      ...entry,
      sql: await readFile(entry.filePath, "utf8"),
    })),
  );
}
