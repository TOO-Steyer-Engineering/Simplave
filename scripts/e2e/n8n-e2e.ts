/**
 * End-to-End-Test für den n8n-Automations-Baustein gegen den laufenden
 * Self-Hosted-Stack. Nutzt die echten Lifecycle-Funktionen aus
 * src/lib/runtime/docker.server.ts.
 *
 *   npx tsx scripts/e2e/n8n-e2e.ts
 *
 * Schritte:
 *  1. n8n_automation-DB-Rolle Passwort setzen (mirror der App-Logik)
 *  2. n8n-Container starten (launchN8nContainer) + Health abwarten
 *  3. Least-Privilege prüfen: Lesen von automation.overdue_invoices OK,
 *     Lesen von finance.invoices MUSS scheitern
 *  4. Vorlage importieren + verifizieren
 *  5. runtime-config n8n-Block persistieren
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { Client } from "pg";

import {
  DEFAULT_N8N_OPTIONS,
  buildPostgresDatabaseUrl,
  generateN8nEncryptionKey,
  generatePassword,
  importN8nWorkflowFile,
  isContainerRunning,
  launchN8nContainer,
  waitForN8nReady,
} from "../../src/lib/runtime/docker.server";

const execAsync = promisify(exec);
const CONFIG_PATH = path.join(process.cwd(), "data", "runtime-config.json");
const TEMPLATES_DIR = path.join(process.cwd(), "automations", "templates");

const APP_URL = process.env.EASYERP_APP_URL ?? "http://localhost:3000";

function ok(label: string) {
  console.log(`  \u2714 ${label}`);
}
function fail(label: string): never {
  console.error(`  \u2718 ${label}`);
  process.exitCode = 1;
  throw new Error(label);
}

async function main() {
  const raw = await readFile(CONFIG_PATH, "utf8");
  const config = JSON.parse(raw) as {
    selfHostedDocker?: {
      containerName?: string;
      databaseName?: string;
      username?: string;
      password?: string;
      port?: number;
    };
    n8n?: Record<string, unknown>;
  };
  const docker = config.selfHostedDocker;
  if (!docker?.containerName || !docker.password) {
    fail("Kein Self-Hosted-Docker-Stack in runtime-config.json.");
  }

  const databaseName = docker!.databaseName ?? "postgres";
  const dbUsername = docker!.username ?? "postgres";
  const dbPort = docker!.port ?? 5433;
  const superuserDbUrl = buildPostgresDatabaseUrl({
    username: dbUsername,
    password: docker!.password!,
    port: dbPort,
    databaseName,
  });

  const encryptionKey = generateN8nEncryptionKey();
  const dbRolePassword = generatePassword();

  console.log("\n[0/5] Aufräumen: alten Container + Volume entfernen …");
  // Vor jeglicher DB-Bereinigung sicherstellen, dass kein n8n mehr verbunden ist
  // (sonst kollidiert DROP SCHEMA CASCADE mit aktiven n8n-Verbindungen/Locks).
  await execAsync(`docker rm -f ${DEFAULT_N8N_OPTIONS.containerName}`).catch(() => undefined);
  await execAsync(`docker volume rm -f ${DEFAULT_N8N_OPTIONS.containerName}-data`).catch(() => undefined);
  ok("Container + Volume entfernt");

  console.log("\n[1/5] DB-Rolle n8n_automation einrichten …");
  {
    const safe = dbRolePassword.replace(/'/gu, "''");
    const admin = new Client({ connectionString: superuserDbUrl });
    admin.on("error", () => undefined);
    await admin.connect();
    try {
      await admin.query(
        `DO $do$
         BEGIN
           IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'n8n_automation') THEN
             EXECUTE 'CREATE ROLE n8n_automation LOGIN PASSWORD ''${safe}''';
           ELSE
             EXECUTE 'ALTER ROLE n8n_automation WITH LOGIN PASSWORD ''${safe}''';
           END IF;
         END
         $do$;`,
      );
      await admin.query(
        `GRANT CONNECT, CREATE ON DATABASE "${databaseName.replace(/"/gu, '""')}" TO n8n_automation`,
      );
      // Sauberer E2E-Lauf: evtl. vorhandenes n8n-Schema verwerfen, damit n8n es
      // frisch (als Owner) anlegt. Das Schema gehört ggf. n8n_automation, daher
      // temporär Mitgliedschaft erlangen (postgres hat ADMIN auf die selbst
      // angelegte Rolle) und anschließend wieder entziehen.
      // HINWEIS: explizit den Rollennamen statt CURRENT_USER verwenden – das
      // supabase/postgres-Image segfaultet bei `GRANT role TO CURRENT_USER`.
      const adminRole = `"${dbUsername.replace(/"/gu, '""')}"`;
      await admin.query(`GRANT n8n_automation TO ${adminRole}`).catch(() => undefined);
      await admin.query(`DROP SCHEMA IF EXISTS n8n CASCADE`);
      await admin.query(`REVOKE n8n_automation FROM ${adminRole}`).catch(() => undefined);
      ok("Rolle/Passwort gesetzt, CREATE-on-DB erteilt, n8n-Schema bereinigt");
    } finally {
      await admin.end().catch(() => undefined);
    }
  }

  console.log("\n[2/5] n8n-Container starten …");
  const publicBaseUrl = `${APP_URL.replace(/\/+$/u, "")}/api/automations`;

  await launchN8nContainer({
    containerName: DEFAULT_N8N_OPTIONS.containerName,
    imageTag: DEFAULT_N8N_OPTIONS.imageTag,
    port: DEFAULT_N8N_OPTIONS.port,
    databaseHost: docker!.containerName!,
    databasePort: 5432,
    databaseName,
    databaseUser: DEFAULT_N8N_OPTIONS.databaseUser,
    databasePassword: dbRolePassword,
    databaseSchema: DEFAULT_N8N_OPTIONS.databaseSchema,
    encryptionKey,
    publicBaseUrl,
  });
  ok("Container gestartet");
  await waitForN8nReady({ containerName: DEFAULT_N8N_OPTIONS.containerName, port: DEFAULT_N8N_OPTIONS.port });
  ok("Healthcheck /healthz erfolgreich");
  if (!(await isContainerRunning(DEFAULT_N8N_OPTIONS.containerName))) {
    fail("Container läuft nicht.");
  }
  ok("Container läuft");

  // Loopback-Bindung verifizieren
  const { stdout: ports } = await execAsync(
    `docker inspect -f '{{json .NetworkSettings.Ports}}' ${DEFAULT_N8N_OPTIONS.containerName}`,
  );
  if (!ports.includes("127.0.0.1")) {
    fail(`Port nicht an Loopback gebunden: ${ports.trim()}`);
  }
  ok(`Port nur an Loopback gebunden: ${ports.trim()}`);

  console.log("\n[3/5] Least-Privilege prüfen …");
  {
    const n8nUrl = buildPostgresDatabaseUrl({
      username: DEFAULT_N8N_OPTIONS.databaseUser,
      password: dbRolePassword,
      port: dbPort,
      databaseName,
    });
    const rclient = new Client({ connectionString: n8nUrl });
    await rclient.connect();
    try {
      await rclient.query("SELECT * FROM automation.overdue_invoices LIMIT 1");
      ok("n8n_automation darf automation.overdue_invoices lesen");

      let blocked = false;
      try {
        await rclient.query("SELECT * FROM finance.invoices LIMIT 1");
      } catch {
        blocked = true;
      }
      if (!blocked) {
        fail("SICHERHEITSPROBLEM: n8n_automation konnte finance.invoices lesen!");
      }
      ok("Zugriff auf finance.invoices korrekt verweigert");

      let authBlocked = false;
      try {
        await rclient.query("SELECT * FROM auth.users LIMIT 1");
      } catch {
        authBlocked = true;
      }
      if (!authBlocked) {
        fail("SICHERHEITSPROBLEM: n8n_automation konnte auth.users lesen!");
      }
      ok("Zugriff auf auth.users korrekt verweigert");
    } finally {
      await rclient.end().catch(() => undefined);
    }
  }

  console.log("\n[4/5] Vorlage importieren …");
  {
    const manifestRaw = await readFile(path.join(TEMPLATES_DIR, "index.json"), "utf8");
    const manifest = JSON.parse(manifestRaw) as { templates?: { id: string; file: string }[] };
    const first = manifest.templates?.[0];
    if (!first) fail("Keine Vorlage im Manifest.");
    await importN8nWorkflowFile(
      DEFAULT_N8N_OPTIONS.containerName,
      path.join(TEMPLATES_DIR, first!.file),
      first!.file,
    );
    ok(`Vorlage importiert: ${first!.file}`);

    const { stdout } = await execAsync(
      `docker exec ${DEFAULT_N8N_OPTIONS.containerName} n8n list:workflow 2>/dev/null || true`,
    );
    const count = stdout.split("\n").filter((l) => l.trim().length > 0).length;
    if (count < 1) {
      fail("Kein Workflow nach Import gefunden.");
    }
    ok(`Workflows in n8n: ${count}`);
  }

  console.log("\n[5/5] runtime-config persistieren …");
  {
    const next = {
      ...config,
      n8n: {
        enabled: true,
        containerName: DEFAULT_N8N_OPTIONS.containerName,
        imageTag: DEFAULT_N8N_OPTIONS.imageTag,
        port: DEFAULT_N8N_OPTIONS.port,
        encryptionKey,
        dbRolePassword,
        startedAt: new Date().toISOString(),
      },
    };
    await writeFile(CONFIG_PATH, `${JSON.stringify(next, null, 2)}\n`, "utf8");
    ok("n8n-Block in runtime-config.json gespeichert");
  }

  console.log("\nE2E erfolgreich abgeschlossen. \u2714\n");
}

main().catch((error) => {
  console.error("\nE2E fehlgeschlagen:", error instanceof Error ? error.message : error);
  process.exit(1);
});
