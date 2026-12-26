import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const clientSrc = readFileSync(join(dir, "..", "PayrollClient.tsx"), "utf8");
const pageSrc = readFileSync(join(dir, "..", "[tab]", "page.tsx"), "utf8");

describe("Payroll öffnet die Periode aus der URL", () => {
  it("Hub-Query period landet im Client", () => {
    expect(pageSrc).toContain("initialPeriodId");
    expect(clientSrc).toContain("initialPeriodId");
    expect(clientSrc).toContain("loadPeriodData");
  });
});
