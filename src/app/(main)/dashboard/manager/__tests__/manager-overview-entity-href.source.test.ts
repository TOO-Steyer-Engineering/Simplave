import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const clientSrc = readFileSync(join(dir, "..", "ManagerOverviewClient.tsx"), "utf8");
const pageSrc = readFileSync(join(dir, "..", "page.tsx"), "utf8");

describe("Manager-Überblick verlinkt auf Datensätze", () => {
  it("Onboarding-Aufgaben führen zur Checkliste", () => {
    expect(pageSrc).toContain("checklistId");
    expect(clientSrc).toContain("Routes.hr.onboardingChecklist");
    expect(clientSrc).not.toMatch(
      /openTasks\.map[\s\S]*href=\{`\$\{Routes\.hr\.onboarding\}\?status=IN_PROGRESS`\}/,
    );
  });

  it("ablaufende Qualifikationen führen zum Mitarbeiter", () => {
    expect(pageSrc).toContain("employeeId");
    expect(clientSrc).toContain("employeeDetailHref");
  });
});
