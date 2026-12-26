/**
 * Wendet ausstehende lokale Migrationen an (inkl. favicon_file_id, avatar_url).
 * Nutzt databaseUrl aus data/runtime-config.json oder DATABASE_URL.
 *
 *   npx tsx scripts/apply-pending-migrations.ts
 */
import { exec } from "node:child_process";
import { promisify } from "node:util";

import { ensureDatabaseCompat } from "../src/lib/database/compat-bootstrap.server";
import { installDatabaseSchema } from "../src/lib/database/schema-installer";
import { resolveDatabaseUrl } from "./lib/resolve-database-url";

const execAsync = promisify(exec);

async function reloadPostgrestIfPossible() {
  await execAsync("docker kill -s SIGUSR1 easyerp-postgrest 2>/dev/null || true").catch(
    () => undefined,
  );
}

async function main() {
  const databaseUrl = await resolveDatabaseUrl();
  console.log("[1/3] Datenbank-Stack + Schema-Patches …");
  const compat = await ensureDatabaseCompat(databaseUrl);
  console.log("      " + compat.notes.join(" | "));

  console.log("[2/3] Ausstehende Migrationen anwenden …");
  const result = await installDatabaseSchema(databaseUrl, {
    onProgress: (p) => {
      if (p.phase === "installing" && p.currentMigrationName) {
        console.log(`      → ${p.currentMigrationName}`);
      }
    },
  });
  console.log(
    `      Fertig: ${result.appliedMigrationCount} Migrationen gesamt, zuletzt ${result.lastInstalledVersion ?? "—"}.`,
  );
  if (result.queuedMigrationCount === 0) {
    console.log("      (Keine neuen Migrationen — Schema bereits aktuell.)");
  }

  console.log("[3/3] PostgREST-Schema-Cache neu laden …");
  await reloadPostgrestIfPossible();
  console.log("      Erledigt.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
