import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("Personal Legacy-Blätter bleiben im Hub", () => {
  it("leitet Mitarbeiterliste ohne embeddedInHub in den Personal-Hub um", () => {
    const src = readFileSync(join(dir, "hr-core-employees/page.tsx"), "utf8");
    expect(src).toMatch(/embeddedInHub/);
    expect(src).toMatch(/personalLegacySearchToHubHref\("employees"/);
    expect(src).toMatch(/if\s*\(\s*!embeddedInHub\s*\)/);
  });

  it("leitet Payroll-Tabs ohne embeddedInHub in den Personal-Hub um", () => {
    const src = readFileSync(join(dir, "hr-core-payroll/[tab]/page.tsx"), "utf8");
    expect(src).toMatch(/embeddedInHub/);
    expect(src).toMatch(/personalLegacySearchToHubHref/);
    expect(src).toMatch(/if\s*\(\s*!embeddedInHub\s*\)/);
  });

  it("leitet Legacy-Aliases direkt in den Personal-Hub", () => {
    const employeesAlias = readFileSync(join(dir, "employees/page.tsx"), "utf8");
    const payrollIndex = readFileSync(join(dir, "hr-core-payroll/page.tsx"), "utf8");
    expect(employeesAlias).toMatch(/personalLegacySearchToHubHref\("employees"/);
    expect(employeesAlias).not.toMatch(/Routes\.hr\.employees/);
    expect(payrollIndex).toMatch(/personalHubHref/);
    expect(payrollIndex).not.toMatch(/Routes\.hr\.payrollPeriods/);
  });
});
