/**
 * Liest den Datenbank-Block aus data/runtime-config.json (mit Legacy-Fallback `supabase`).
 */

export function readRuntimeDatabaseBlock(config) {
  return config?.database ?? config?.supabase ?? null;
}

export function readRuntimeDatabaseUrl(config) {
  return readRuntimeDatabaseBlock(config)?.databaseUrl?.trim() ?? null;
}

export function readRuntimeDataApiUrl(config) {
  return readRuntimeDatabaseBlock(config)?.url?.trim() ?? null;
}
