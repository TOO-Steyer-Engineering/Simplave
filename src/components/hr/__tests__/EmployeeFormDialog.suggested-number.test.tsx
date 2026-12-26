/** @vitest-environment jsdom */

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import { EmployeeFormDialog } from "@/components/hr/EmployeeFormDialog";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/app/(main)/dashboard/hr/hr-core-employees/modal-actions", () => ({
  saveEmployeeFromModal: vi.fn(),
}));

vi.mock("@/components/system/CountryCombobox", () => ({
  CountryCombobox: () => null,
}));

vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: () => null,
  birthDateCalendarBounds: () => ({}),
}));

describe("EmployeeFormDialog suggested number", () => {
  it("füllt die nächste Personalnummer aus dem Nummernkreis vor", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <EmployeeFormDialog
          open
          onOpenChange={() => {}}
          mode="create"
          departments={[]}
          locations={[]}
          managers={[]}
          costCenters={[]}
          suggestedEmployeeNumber="EMP-00042"
        />
      </I18nProvider>,
    );

    const field = screen.getByLabelText(
      de.dashboard.personnel.hrCore.employees.form.personalNumber,
    ) as HTMLInputElement;
    expect(field.value).toBe("EMP-00042");
    expect(field.placeholder).toBe("EMP-00042");
  });

  it("füllt Name und E-Mail aus dem Access-Benutzer vor", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <EmployeeFormDialog
          open
          onOpenChange={() => {}}
          mode="create"
          departments={[]}
          locations={[]}
          managers={[]}
          costCenters={[]}
          linkUserId="u1"
          createPrefill={{
            first_name: "Max",
            last_name: "Mustermann",
            email: "max@example.com",
            work_email: "max@example.com",
          }}
        />
      </I18nProvider>,
    );

    expect(
      (screen.getByLabelText(de.dashboard.personnel.hrCore.employees.form.firstNameRequired) as HTMLInputElement)
        .value,
    ).toBe("Max");
    expect(
      (screen.getByLabelText(de.dashboard.personnel.hrCore.employees.form.lastNameRequired) as HTMLInputElement)
        .value,
    ).toBe("Mustermann");
    expect(
      (screen.getByLabelText(de.dashboard.personnel.hrCore.employees.form.loginEmail) as HTMLInputElement).value,
    ).toBe("max@example.com");
  });

  it("setzt sichtbare Feldkanten auf Inputs, Selects und DatePicker", () => {
    const src = readFileSync(join(process.cwd(), "src/components/hr/EmployeeFormDialog.tsx"), "utf8");
    expect(src).toContain("formSheetControlClass");
    expect(src).toContain("cn(formDialogControlClass, formSheetControlClass)");
    expect(src).toMatch(/<DatePicker[\s\S]*?formSheetControlClass/);
    expect(src).toContain("cn(formDialogFieldClassName, formSheetControlClass)");
  });
});
