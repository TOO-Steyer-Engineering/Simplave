/**
 * Schemas, die PostgREST ueber `PGRST_DB_SCHEMAS` ausliefert — die einzige
 * Quelle der Wahrheit. Gesetzt wird die Liste in `docker-actions.ts` beim
 * Start des PostgREST-Containers.
 *
 * Fehlt hier ein Schema, das die Anwendung per `.schema("…")` anspricht, ist es
 * ueber die REST-API unerreichbar: PostgREST antwortet mit PGRST106
 * ("The schema must be one of the following"). Nichts am Build oder an den
 * Migrationen warnt davor — das Schema existiert in der Datenbank, die Rechte
 * stimmen, nur der Weg dorthin fehlt.
 *
 * Deshalb prueft `__tests__/postgrest-db-schemas.test.ts` diese Liste gegen alle
 * `CREATE SCHEMA` in `database/migrations/` und gegen jedes `.schema("…")` im
 * Anwendungscode. Ein neu angelegtes Schema muss entweder hier oder in
 * `POSTGREST_INTERNAL_SCHEMAS` stehen, sonst schlaegt der Test fehl.
 *
 * Das erste Element ist das Standard-Schema fuer Anfragen ohne `.schema(…)`.
 */
export const POSTGREST_EXPOSED_SCHEMAS = [
  "public",
  "storage",
  "graphql_public",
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
  "chat",
  "search",
] as const;

/**
 * Schemas, die Migrationen anlegen, die aber bewusst **nicht** ueber PostgREST
 * erreichbar sind. Jeder Eintrag braucht eine Begruendung — sonst ist der
 * Eintrag hier nur eine stillgelegte Fehlermeldung.
 *
 * - `app`: reine SQL-Hilfsfunktionen (`app.current_tenant_id()`), aufgerufen aus
 *   RLS-Regeln heraus, nie von der Anwendung.
 */
export const POSTGREST_INTERNAL_SCHEMAS = ["app"] as const;

/**
 * Schemas, die nicht aus unseren Migrationen stammen, sondern das
 * `supabase/postgres`-Image bzw. PostgREST selbst mitbringt.
 */
export const POSTGREST_BASE_SCHEMAS = ["public", "storage", "graphql_public"] as const;

/** Wert fuer die Container-Umgebungsvariable `PGRST_DB_SCHEMAS`. */
export const POSTGREST_DB_SCHEMAS = POSTGREST_EXPOSED_SCHEMAS.join(",");
