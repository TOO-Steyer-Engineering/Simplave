/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

describe("AppTableColumnHeader filter counts", () => {
  it("zeigt die Anzahl rechts neben der Filteroption", () => {
    render(
      <AppTableColumnHeader
        title="Status"
        sortable={false}
        filterValue=""
        onFilterChange={() => {}}
        filterOptions={[
          { value: "", label: "Alle", count: 7 },
          { value: "open", label: "Offen", count: 4 },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Status/ }));
    expect(screen.getByRole("menuitem", { name: /Offen/ }).textContent).toContain("4");
    expect(screen.getByRole("menuitem", { name: /Alle/ }).textContent).toContain("7");
  });
});
