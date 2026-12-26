import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EMPLOYEE_FORM_SAVE_BAR_CLASS } from "../EmployeeFormSaveBar";

const clientSrc = readFileSync(
  new URL("../EmployeeDetailClient.tsx", import.meta.url),
  "utf8",
);

describe("employee detail section save bar", () => {
  it("pins Speichern top-right as a primary button", () => {
    expect(EMPLOYEE_FORM_SAVE_BAR_CLASS).toContain("sticky top-0");
    expect(EMPLOYEE_FORM_SAVE_BAR_CLASS).toContain("justify-end");
  });

  it("saves core, org and profile through one primary button in the action bar", () => {
    // Speichern sitzt in der Fußleiste und schickt das Formular des aktiven Tabs ab.
    const actionBar = readFileSync(new URL("../../EmployeeDetailActionBar.tsx", import.meta.url), "utf8");
    expect(clientSrc).toContain('<form id="employee-detail-form-core"');
    expect(clientSrc).toContain('<form id="employee-detail-form-org"');
    expect(clientSrc).toContain('<form id="employee-detail-form-profile"');
    expect(actionBar).toContain("employeeDetailTabFormId(tab)");
    expect(actionBar).toMatch(/type="submit"\s+form=\{activeTabFormId\}\s+size="sm"\s+variant="default"/);
  });

  it("does not mix outline Speichern buttons on the identity tabs", () => {
    const coreToEmployment = clientSrc.slice(
      clientSrc.indexOf('{tab === "core"'),
      clientSrc.indexOf('{tab === "employment"'),
    );
    expect(coreToEmployment).not.toContain('variant="outline" size="sm" disabled={!data.canEdit} type="submit"');
  });
});
