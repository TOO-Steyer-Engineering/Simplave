import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const HUB_PAGES = [
  "src/app/(main)/dashboard/finance/page.tsx",
  "src/app/(main)/dashboard/finance/sales/page.tsx",
  "src/app/(main)/dashboard/inventory/page.tsx",
  "src/app/(main)/dashboard/hr/page.tsx",
  "src/app/(main)/dashboard/planning/page.tsx",
  "src/app/(main)/company/overview/page.tsx",
] as const;

describe("module hubs embed content", () => {
  it("nutzen keinen ModuleHubTabPlaceholder mehr", () => {
    for (const rel of HUB_PAGES) {
      const src = readFileSync(path.join(process.cwd(), rel), "utf8");
      expect(src, rel).not.toContain("ModuleHubTabPlaceholder");
      expect(src, rel).not.toContain("Listenansicht folgt");
    }
  });
});
