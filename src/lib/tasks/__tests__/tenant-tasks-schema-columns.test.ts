import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(join(process.cwd(), "src/lib/tasks/tenant-tasks-service.ts"), "utf8");

function profileSelects(source: string): string[] {
  return [...source.matchAll(/from\("profiles"\)\s*\n\s*\.select\("([^"]+)"\)/g)].map((m) => m[1]);
}

describe("Aufgaben-Peek Spalten", () => {
  it("liest profiles nur mit display_name und email, nicht first_name/last_name", () => {
    const selects = profileSelects(src);
    expect(selects.length).toBeGreaterThan(0);
    for (const columns of selects) {
      expect(columns).toContain("display_name");
      expect(columns).toContain("email");
      expect(columns).not.toMatch(/\bfirst_name\b/);
      expect(columns).not.toMatch(/\blast_name\b/);
    }
  });

  it("verwendet employee_number statt personnel_number am Mitarbeiter-Bezug", () => {
    expect(src).not.toContain("personnel_number");
    expect(src).toMatch(/from\("hr_core_employees"\)[\s\S]{0,80}select\("[^"]*employee_number[^"]*"\)/);
  });
});
