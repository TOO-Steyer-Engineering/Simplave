/** @vitest-environment jsdom */

import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  ShellHeaderInsetProvider,
  useShellHeaderInsetRender,
} from "@/components/shell/ShellHeaderInset";
import { EmployeeDetailHeader } from "../EmployeeDetailHeader";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/dashboard/hr/hr-core-employees/e1",
  useSearchParams: () => new URLSearchParams("tab=org"),
}));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

function HeaderSlot() {
  const inset = useShellHeaderInsetRender();
  return <div data-testid="subheader">{inset}</div>;
}

describe("EmployeeDetailHeader subheader", () => {
  it("legt die L3-Tabs in den Shell-Subheader", () => {
    render(
      <ShellHeaderInsetProvider>
        <HeaderSlot />
        <EmployeeDetailHeader />
      </ShellHeaderInsetProvider>,
    );

    const subheader = screen.getByTestId("subheader");
    expect(subheader.textContent).toContain(
      "dashboard.personnel.hrCore.employees.sections.org",
    );
    expect(subheader.textContent).toContain(
      "dashboard.personnel.hrCore.employees.sections.core",
    );
    expect(subheader.textContent).toContain(
      "dashboard.personnel.hrCore.employees.sections.assignments",
    );
  });
});
