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

  it("uses the shared save bar on core, org, profile, and employment tabs", () => {
    expect(clientSrc).toContain("import { EmployeeFormSaveBar } from \"./EmployeeFormSaveBar\"");
    expect(clientSrc.match(/<EmployeeFormSaveBar /g)?.length).toBe(4);
  });

  it("does not mix outline Speichern buttons on the identity tabs", () => {
    const coreToEmployment = clientSrc.slice(
      clientSrc.indexOf('{tab === "core"'),
      clientSrc.indexOf('{tab === "employment"'),
    );
    expect(coreToEmployment).not.toContain('variant="outline" size="sm" disabled={!data.canEdit} type="submit"');
  });
});
