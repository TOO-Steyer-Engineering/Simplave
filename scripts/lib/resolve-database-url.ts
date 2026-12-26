/**
 * Liest databaseUrl aus DATABASE_URL oder data/runtime-config.json.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

const CONFIG_PATH = path.join(process.cwd(), "data", "runtime-config.json");

export async function resolveDatabaseUrl(): Promise<string> {
  if (process.env.DATABASE_URL?.trim()) {
    return process.env.DATABASE_URL.trim();
  }
  try {
    const raw = await readFile(CONFIG_PATH, "utf8");
    const config = JSON.parse(raw) as {
      database?: { databaseUrl?: string };
      supabase?: { databaseUrl?: string };
    };
    const url =
      config.database?.databaseUrl?.trim() ?? config.supabase?.databaseUrl?.trim();
    if (url) return url;
  } catch {
    /* ignore */
  }
  throw new Error(
    "Keine databaseUrl gefunden. Setze DATABASE_URL oder lege data/runtime-config.json an.",
  );
}

/** Erlaubt Reset nur für lokale / Self-Hosted-Verbindungen. */
export function assertSafeDatabaseResetTarget(databaseUrl: string): void {
  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error("databaseUrl ist keine gültige URL.");
  }

  const host = parsed.hostname.toLowerCase();
  const allowedHosts = new Set(["localhost", "127.0.0.1", "::1", "easyerp-postgres"]);
  if (!allowedHosts.has(host)) {
    throw new Error(
      `db:reset ist nur für lokale Datenbanken erlaubt (Host: ${host}). ` +
        "Setze DATABASE_URL auf localhost/easyerp-postgres oder nutze die App-Einrichtung.",
    );
  }
}

export function quotePgIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

export function splitDatabaseUrl(databaseUrl: string): {
  maintenanceUrl: string;
  databaseName: string;
} {
  const parsed = new URL(databaseUrl);
  const databaseName = decodeURIComponent(parsed.pathname.replace(/^\//, "")) || "postgres";
  parsed.pathname = "/postgres";
  return { maintenanceUrl: parsed.toString(), databaseName };
}
