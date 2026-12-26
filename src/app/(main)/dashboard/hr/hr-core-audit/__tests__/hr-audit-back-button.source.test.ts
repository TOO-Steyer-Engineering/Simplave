import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const src = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "..", "HrAuditListClient.tsx"),
  "utf8",
);

describe("HR-Audit-Liste Zurück", () => {
  it("zeigt einen BackButton zurück zum Personal-Hub", () => {
    expect(src).toContain("BackButton");
    expect(src).toContain('personalHubHref("overview")');
    expect(src).toContain("dashboard.personnel.hrCore.audit.backToHr");
  });
});
