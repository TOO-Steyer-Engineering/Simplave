/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";
import { OrgChartPersonAssignMenu } from "../OrgChartPersonAssignMenu";
import type { OrgChartDepartment, OrgChartPerson } from "../_lib/org-chart-types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("../_actions/org-chart-departments", () => ({
  updateEmployeeDepartment: vi.fn(async () => ({ ok: true })),
}));

const person: OrgChartPerson = {
  id: "p1",
  firstName: "Max",
  lastName: "Mustermann",
  jobTitle: null,
  email: null,
  phone: null,
  mobilePhone: null,
  photoUrl: null,
  departmentId: null,
  projects: [],
};

const departments: OrgChartDepartment[] = [
  {
    id: "d1",
    name: "Baustelle",
    code: null,
    parentDepartmentId: null,
    headEmployeeId: null,
  },
  {
    id: "d2",
    name: "Office",
    code: null,
    parentDepartmentId: null,
    headEmployeeId: null,
  },
];

describe("OrgChartPersonAssignMenu", () => {
  it("öffnet ein Dropdown statt eines Dialogs", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <OrgChartPersonAssignMenu person={person} departments={departments} />
      </I18nProvider>,
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: de.orgChart.editPerson }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen.getByRole("menuitemradio", { name: de.orgChart.dialog.personDepartmentNone }),
    ).toBeTruthy();
    expect(screen.getByRole("menuitemradio", { name: "Baustelle" })).toBeTruthy();
    expect(screen.getByRole("menuitemradio", { name: "Office" })).toBeTruthy();
  });
});
