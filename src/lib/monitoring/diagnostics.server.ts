import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

import { Client } from "pg";

import { getLocalDatabaseMigrationInventory } from "@/lib/database/migration-catalog";
import {
  getDatabaseRuntimeSettings,
  getRuntimeMailServiceConfig,
  getRuntimeMonitoringConfig,
} from "@/lib/database/runtime.server";
import { gotenbergUrl } from "@/lib/pdf/gotenberg.server";

/**
 * Betriebszustand für den Diagnose-Zugang: Dienste, Migrationen, Mail-Warteschlange.
 * Enthält keine Mailinhalte, Betreffzeilen, Empfänger oder Kundendaten, nur Zähler,
 * Zeitpunkte, Ids und Fehlertexte der Dienste.
 */

const PROBE_TIMEOUT_MS = 4000;

type Probe = { ok: boolean; status: number | null; error?: string };

async function probe(url: string): Promise<Probe> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(PROBE_TIMEOUT_MS), cache: "no-store" });
    return { ok: res.ok, status: res.status };
  } catch (error) {
    return { ok: false, status: null, error: error instanceof Error ? error.message : String(error) };
  }
}

async function readBuildStamp(): Promise<unknown> {
  try {
    return JSON.parse(await readFile(path.join(process.cwd(), "build-stamp.json"), "utf8"));
  } catch {
    return null;
  }
}

/** Fehlertexte kürzen; Adressen darin unkenntlich machen. */
export function redactError(text: string | null | undefined, max = 400): string | null {
  if (!text) return null;
  return text.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "<adresse>").slice(0, max);
}

async function mailQueue(databaseUrl: string) {
  const client = new Client({ connectionString: databaseUrl, connectionTimeoutMillis: 5000, statement_timeout: 8000 });
  await client.connect();
  try {
    const counts = await client.query<{ job_type: string; status: string; n: string }>(
      `SELECT job_type, status, count(*)::text AS n
         FROM mail.jobs
        WHERE created_at > now() - interval '24 hours' OR status IN ('pending', 'running')
        GROUP BY 1, 2 ORDER BY 1, 2`,
    );
    const dead = await client.query<{ id: string; job_type: string; attempts: number; last_error: string | null; finished_at: string | null }>(
      `SELECT id::text, job_type, attempts, last_error, finished_at
         FROM mail.jobs
        WHERE status = 'dead' AND finished_at > now() - interval '7 days'
        ORDER BY finished_at DESC LIMIT 20`,
    );
    const stuck = await client.query<{ id: string; job_type: string; status: string; attempts: number; run_at: string; locked_at: string | null; last_error: string | null }>(
      `SELECT id::text, job_type, status, attempts, run_at, locked_at, last_error
         FROM mail.jobs
        WHERE (status = 'running' AND locked_at < now() - interval '15 minutes')
           OR (status = 'pending' AND run_at < now() - interval '10 minutes')
        ORDER BY run_at LIMIT 20`,
    );
    const unsent = await client.query<{ id: string; send_status: string; send_attempts: number | null; send_error: string | null; created_at: string }>(
      `SELECT id::text, send_status, send_attempts, send_error, created_at
         FROM mail.email_messages
        WHERE direction = 'outbound'
          AND (send_status = 'failed' OR (send_status IN ('queued', 'sending') AND created_at < now() - interval '5 minutes'))
          AND created_at > now() - interval '14 days'
        ORDER BY created_at DESC LIMIT 20`,
    );
    const accounts = await client.query<{ provider: string; status: string | null; last_error: string | null; n: string }>(
      `SELECT provider::text AS provider, status, left(last_error, 300) AS last_error, count(*)::text AS n
         FROM mail.email_accounts GROUP BY 1, 2, 3`,
    ).catch(() => ({ rows: [] as { provider: string; status: string | null; last_error: string | null; n: string }[] }));
    const applied = await client
      .query<{ version: string }>(`SELECT version FROM supabase_migrations.schema_migrations`)
      .then((r) => r.rows.map((row) => row.version))
      .catch(() => null);
    return {
      jobs24h: counts.rows.map((r) => ({ type: r.job_type, status: r.status, count: Number(r.n) })),
      deadJobs7d: dead.rows.map((r) => ({ ...r, last_error: redactError(r.last_error) })),
      stuckJobs: stuck.rows.map((r) => ({ ...r, last_error: redactError(r.last_error) })),
      unsentMessages: unsent.rows.map((r) => ({ ...r, send_error: redactError(r.send_error) })),
      accounts: accounts.rows.map((r) => ({ provider: r.provider, status: r.status, lastError: redactError(r.last_error), count: Number(r.n) })),
      appliedMigrations: applied,
    };
  } finally {
    await client.end().catch(() => undefined);
  }
}

export async function collectDiagnostics() {
  const [settings, mailConfig, monitoring, build, local] = await Promise.all([
    getDatabaseRuntimeSettings(),
    getRuntimeMailServiceConfig(),
    getRuntimeMonitoringConfig(),
    readBuildStamp(),
    getLocalDatabaseMigrationInventory().catch(() => []),
  ]);
  const gotenberg = gotenbergUrl();
  const [gotenbergHealth, mailServiceHealth] = await Promise.all([
    gotenberg ? probe(`${gotenberg}/health`) : Promise.resolve(null),
    mailConfig?.port ? probe(`http://127.0.0.1:${mailConfig.port}/health`) : Promise.resolve(null),
  ]);

  let mail: Awaited<ReturnType<typeof mailQueue>> | { error: string } | null = null;
  if (settings.databaseUrl) {
    mail = await mailQueue(settings.databaseUrl).catch((error) => ({ error: error instanceof Error ? error.message : String(error) }));
  }
  const applied = mail && "appliedMigrations" in mail ? mail.appliedMigrations : null;
  const pendingMigrations = applied ? local.filter((m) => !applied.includes(m.version)).map((m) => m.filename) : null;
  if (mail && "appliedMigrations" in mail) delete (mail as { appliedMigrations?: unknown }).appliedMigrations;

  return {
    at: new Date().toISOString(),
    build,
    uptimeSeconds: Math.round(process.uptime()),
    services: { gotenberg: gotenbergHealth, mailService: mailServiceHealth },
    database: { pendingMigrations },
    mail,
    smokeTest: {
      configured: Boolean(monitoring.smokeAccountId),
      last: monitoring.lastSmoke ? { ...monitoring.lastSmoke, error: redactError(monitoring.lastSmoke.error) } : null,
    },
  };
}
