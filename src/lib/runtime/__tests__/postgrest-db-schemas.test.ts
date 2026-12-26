import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  POSTGREST_BASE_SCHEMAS,
  POSTGREST_DB_SCHEMAS,
  POSTGREST_EXPOSED_SCHEMAS,
  POSTGREST_INTERNAL_SCHEMAS,
} from "../postgrest-db-schemas";

const migrationsDirectory = join(process.cwd(), "database/migrations");
const sourceDirectory = join(process.cwd(), "src");

const exposed = new Set<string>(POSTGREST_EXPOSED_SCHEMAS);
const internal = new Set<string>(POSTGREST_INTERNAL_SCHEMAS);
const base = new Set<string>(POSTGREST_BASE_SCHEMAS);

/** Entfernt `--`-Zeilenkommentare, damit auskommentiertes SQL nicht mitzaehlt. */
function stripLineComments(sql: string): string {
  return sql.replace(/--[^\n]*/g, "");
}

/** Alle Schemas, die unsere Migrationen anlegen. */
function schemasCreatedByMigrations(): Map<string, string> {
  const found = new Map<string, string>();
  const files = readdirSync(migrationsDirectory).filter((name) => name.endsWith(".sql")).sort();
  expect(files.length, "Keine Migrationen gefunden").toBeGreaterThan(0);

  for (const file of files) {
    const sql = stripLineComments(readFileSync(join(migrationsDirectory, file), "utf8"));
    for (const match of sql.matchAll(/create\s+schema\s+(?:if\s+not\s+exists\s+)?"?([a-z_][a-z0-9_]*)"?/gi)) {
      const schema = match[1].toLowerCase();
      if (!found.has(schema)) found.set(schema, file);
    }
  }
  return found;
}

function sourceFiles(directory: string): string[] {
  const result: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === "node_modules") continue;
    // Tests sprechen nie echtes PostgREST an; ihre Mocks duerfen frei benennen.
    if (entry.isDirectory() && entry.name === "__tests__") continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) result.push(...sourceFiles(path));
    else if (/\.tsx?$/.test(entry.name)) result.push(path);
  }
  return result;
}

/** Alle Schemas, die der Anwendungscode per `.schema("…")` anspricht. */
function schemasUsedBySupabaseClients(): Map<string, string> {
  const found = new Map<string, string>();
  for (const path of sourceFiles(sourceDirectory)) {
    const code = readFileSync(path, "utf8");
    for (const match of code.matchAll(/\.schema\(\s*"([a-z_][a-z0-9_]*)"\s*\)/g)) {
      const schema = match[1];
      if (!found.has(schema)) found.set(schema, path);
    }
  }
  return found;
}

describe("PGRST_DB_SCHEMAS", () => {
  it("liefert die Liste unveraendert als Container-Variable aus", () => {
    expect(POSTGREST_DB_SCHEMAS).toBe(POSTGREST_EXPOSED_SCHEMAS.join(","));
    expect(POSTGREST_DB_SCHEMAS).not.toMatch(/\s/);
  });

  it("nennt public als Standard-Schema zuerst", () => {
    expect(POSTGREST_EXPOSED_SCHEMAS[0]).toBe("public");
  });

  it("enthaelt keine Dubletten und keine Ueberschneidung mit den internen Schemas", () => {
    expect(exposed.size).toBe(POSTGREST_EXPOSED_SCHEMAS.length);
    expect(internal.size).toBe(POSTGREST_INTERNAL_SCHEMAS.length);
    const both = [...internal].filter((schema) => exposed.has(schema));
    expect(both, `Schema gleichzeitig exponiert und intern: ${both.join(", ")}`).toEqual([]);
  });

  // Der eigentliche Zweck dieses Tests: ein neu angelegtes Schema muss eine
  // bewusste Entscheidung ausloesen. Ohne diese Pruefung faellt das Versaeumnis
  // erst zur Laufzeit als PGRST106 auf — so ist `notes` durchgerutscht.
  it("kennt jedes von den Migrationen angelegte Schema — exponiert oder ausdruecklich intern", () => {
    const unaccounted = [...schemasCreatedByMigrations()]
      .filter(([schema]) => !exposed.has(schema) && !internal.has(schema))
      .map(([schema, file]) => `${schema} (${file})`);

    expect(
      unaccounted,
      "Neues Schema: entweder in POSTGREST_EXPOSED_SCHEMAS aufnehmen oder mit Begruendung " +
        "in POSTGREST_INTERNAL_SCHEMAS eintragen",
    ).toEqual([]);
  });

  it("exponiert nur Schemas, die es auch gibt", () => {
    const created = schemasCreatedByMigrations();
    const unknown = POSTGREST_EXPOSED_SCHEMAS.filter(
      (schema) => !base.has(schema) && !created.has(schema),
    );

    expect(
      unknown,
      `Schema in PGRST_DB_SCHEMAS, aber von keiner Migration angelegt: ${unknown.join(", ")}`,
    ).toEqual([]);
  });

  it("exponiert jedes Schema, das der Anwendungscode per .schema(…) anspricht", () => {
    const missing = [...schemasUsedBySupabaseClients()]
      .filter(([schema]) => !exposed.has(schema))
      .map(([schema, path]) => `${schema} (${path.replace(`${process.cwd()}/`, "")})`);

    expect(
      missing,
      "Zugriff ueber PostgREST scheitert mit PGRST106, solange das Schema nicht in " +
        "POSTGREST_EXPOSED_SCHEMAS steht",
    ).toEqual([]);
  });
});
