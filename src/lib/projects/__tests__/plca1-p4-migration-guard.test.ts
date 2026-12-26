import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("PLCA1 P4 — migration order guard (OP-01)", () => {
  const archive = join(process.cwd(), "database/migrations_archive");
  const migrations = join(process.cwd(), "database/migrations");

  it("fpcf1 migration guards employee_payment_run_items when table is absent", () => {
    const name = readdirSync(archive).find((f) => f.includes("fpcf1_finance_project_allocation_ap_fepr"));
    expect(name).toBeDefined();
    const body = readFileSync(join(archive, name!), "utf8");
    expect(body).toContain("to_regclass('public.employee_payment_run_items')");
  });

  it("fpcf1 timestamp sorts before fepr2 (historical apply order)", () => {
    const all = readdirSync(archive).filter((f) => f.endsWith(".sql"));
    const fpcf = all.find((f) => f.includes("fpcf1_finance_project_allocation_ap_fepr"));
    const fepr = all.find((f) => f.includes("fepr2_finance_canonical_employee_payment_runs"));
    expect(fpcf && fepr).toBeTruthy();
    expect(fpcf! < fepr!).toBe(true);
  });

  it("Baseline enthält die employee_payment_run_items-Tabelle", () => {
    const name = readdirSync(migrations).find((f) => f.endsWith("_schema_baseline.sql"));
    expect(name).toBeDefined();
    const sql = readFileSync(join(migrations, name!), "utf8");
    expect(sql).toContain("CREATE TABLE public.employee_payment_run_items");
  });
});
