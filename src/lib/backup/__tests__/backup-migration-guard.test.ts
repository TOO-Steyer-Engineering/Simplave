import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const directory = join(process.cwd(), "database/migrations");

function baselineSql(): string {
  const name = readdirSync(directory).find((f) => f.endsWith("_schema_baseline.sql"));
  expect(name, "Schema-Baseline fehlt").toBeDefined();
  return readFileSync(join(directory, name!), "utf8");
}

describe("backup_core in der Schema-Baseline", () => {
  it("legt alle vier Tabellen an", () => {
    const sql = baselineSql();
    expect(sql).toContain("CREATE TABLE public.backup_settings");
    expect(sql).toContain("CREATE TABLE public.backup_jobs");
    expect(sql).toContain("CREATE TABLE public.backup_job_items");
    expect(sql).toContain("CREATE TABLE public.backup_lock");
  });

  it("aktiviert RLS auf allen vier Tabellen", () => {
    const sql = baselineSql();
    for (const table of ["backup_settings", "backup_jobs", "backup_job_items", "backup_lock"]) {
      expect(sql, table).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
    }
  });

  it("schützt jede Tabelle einzeln mit dem Admin-Gate", () => {
    const sql = baselineSql();
    const tables = [
      { name: "backup_settings", policy: "backup_settings_admin" },
      { name: "backup_jobs", policy: "backup_jobs_admin" },
      { name: "backup_job_items", policy: "backup_job_items_admin" },
      { name: "backup_lock", policy: "backup_lock_admin" },
    ];

    for (const { name, policy } of tables) {
      expect(sql, `CREATE POLICY ${policy} für ${name} fehlt`).toContain(
        `CREATE POLICY ${policy} ON public.${name}`,
      );
      const policyStart = sql.indexOf(`CREATE POLICY ${policy} ON public.${name}`);
      const nextPolicy = sql.indexOf("CREATE POLICY", policyStart + 10);
      const policyBlock = sql.substring(policyStart, nextPolicy === -1 ? sql.length : nextPolicy);
      expect(policyBlock, `USING Clause mit Admin-Gate für ${name} fehlt`).toContain(
        "USING (public.has_plus_admin())",
      );
      expect(policyBlock, `WITH CHECK Clause mit Admin-Gate für ${name} fehlt`).toContain(
        "WITH CHECK (public.has_plus_admin())",
      );
    }
  });

  it("führt backup_settings als Singleton", () => {
    const sql = baselineSql();
    expect(sql).toContain("CONSTRAINT backup_settings_id_check CHECK (id)");
  });

  it("stellt die Sperr-Funktionen mit den richtigen Signaturen bereit", () => {
    const sql = baselineSql();
    expect(sql).toContain("CREATE FUNCTION public.backup_try_lock(p_owner text, p_ttl_minutes integer DEFAULT 120)");
    expect(sql).toContain("CREATE FUNCTION public.backup_unlock(p_owner text)");
    expect(sql).toContain("locked_until");
    expect(sql).toContain("owner = p_owner");
  });

  it("vergibt das Ausführungsrecht auf die Sperr-Funktionen nur an service_role", () => {
    const sql = baselineSql();
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.backup_try_lock(p_owner text, p_ttl_minutes integer) FROM PUBLIC;",
    );
    expect(sql).toContain(
      "GRANT ALL ON FUNCTION public.backup_try_lock(p_owner text, p_ttl_minutes integer) TO service_role;",
    );
    expect(sql).not.toMatch(
      /GRANT (ALL|EXECUTE) ON FUNCTION public\.backup_try_lock\([^)]+\) TO authenticated/,
    );
    expect(sql).not.toMatch(
      /GRANT (ALL|EXECUTE) ON FUNCTION public\.backup_unlock\([^)]+\) TO authenticated/,
    );
  });

  it("deckelt die Vorhaltezeit der Sperre nach oben (240 Minuten)", () => {
    expect(baselineSql()).toMatch(/LEAST\(\s*GREATEST\(p_ttl_minutes,\s*1\)\s*,\s*240\s*\)/);
  });

  it("enthält has_plus_admin() in derselben Baseline", () => {
    expect(baselineSql()).toMatch(/CREATE FUNCTION public\.has_plus_admin\s*\(/);
  });

  it("enthält kein DROP TABLE", () => {
    expect(baselineSql()).not.toMatch(/DROP TABLE/i);
  });
});
