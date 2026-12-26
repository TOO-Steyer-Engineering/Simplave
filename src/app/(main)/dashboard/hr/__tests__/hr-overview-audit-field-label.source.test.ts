import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));
const panelSrc = readFileSync(join(dir, "..", "HrOverviewPanel.tsx"), "utf8");
const clientSrc = readFileSync(join(dir, "..", "HrOverviewClient.tsx"), "utf8");

describe("HR-Überblick Audit-Feldlabels", () => {
  it("übersetzt field_name über hrAuditFieldLabel statt Rohschlüssel", () => {
    expect(panelSrc).toContain("hrAuditFieldLabel");
    expect(panelSrc).not.toMatch(/fieldLabel:\s*row\.field_name\s*\?\?/);
  });

  it("rendert das übersetzte fieldLabel in der Audit-Liste", () => {
    expect(clientSrc).toContain("{row.fieldLabel}");
  });

  it("verlinkt Audit- und Headcount-Zeilen auf ihr Ziel", () => {
    expect(clientSrc).toContain("row.href");
    expect(clientSrc).toContain("employeesHubUrl");
    expect(clientSrc).toContain('personalHubHref("periods", { period: row.id })');
    expect(panelSrc).toContain("hrAuditEntryHref");
  });
});
