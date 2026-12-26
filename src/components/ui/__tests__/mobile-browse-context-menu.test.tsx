/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AreaCreateProvider } from "@/components/shell/AreaCreateContext";
import {
  AppTable,
  AppTableBody,
  AppTableCell,
  AppTableContextRow,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableRow,
} from "@/components/ui/app-table";
import { BrowseDataTable } from "@/components/ui/browse-data-table";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/inventory/articles",
}));

function renderArticlesTable(
  row: React.ReactNode,
  permissions: string[] = ["inventory.write"],
) {
  return render(
    <AreaCreateProvider grantedPermissions={permissions}>
      <AppTable>
        <AppTableHeader>
          <TableRow>
            <AppTableHead>Artikel</AppTableHead>
            <AppTableHead>Aktionen</AppTableHead>
          </TableRow>
        </AppTableHeader>
        <AppTableBody>{row}</AppTableBody>
      </AppTable>
    </AreaCreateProvider>,
  );
}

describe("Mobile browse long-press context menu", () => {
  it("zeigt Zeilenaktionen per Klick-und-Halten auf der Mobilkarte", () => {
    const onEdit = vi.fn();

    renderArticlesTable(
      <AppTableContextRow
        contextMenuActions={[{ id: "edit", label: "Bearbeiten", onSelect: onEdit }]}
      >
        <AppTableCell>ART-BS-001</AppTableCell>
        <AppTableCell data-mobile-browse-actions="">
          <button type="button" aria-label="Bearbeiten" onClick={onEdit}>
            <svg aria-hidden />
          </button>
        </AppTableCell>
      </AppTableContextRow>,
      [],
    );

    fireEvent.contextMenu(screen.getByText("ART-BS-001"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Bearbeiten" }));

    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("nimmt sichtbare Aktionsknöpfe ins Kontextmenü wenn keine contextMenuActions gesetzt sind", () => {
    const onEdit = vi.fn();

    renderArticlesTable(
      <TableRow>
        <AppTableCell>ART-BS-002</AppTableCell>
        <AppTableCell data-mobile-browse-actions="">
          <button type="button" onClick={onEdit}>
            Bearbeiten
          </button>
        </AppTableCell>
      </TableRow>,
      [],
    );

    fireEvent.contextMenu(screen.getByText("ART-BS-002"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Bearbeiten" }));

    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("legt über das Zeilenmenü an, unabhängig vom globalen Erstellen-Button", () => {
    renderArticlesTable(
      <AppTableContextRow
        contextMenuActions={[{ id: "edit", label: "Bearbeiten", onSelect: vi.fn() }]}
      >
        <AppTableCell>ART-BS-001</AppTableCell>
      </AppTableContextRow>,
    );

    fireEvent.contextMenu(screen.getByText("ART-BS-001"));

    expect(screen.getByRole("menuitem", { name: "Bearbeiten" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "inventory.createArticle" })).toBeTruthy();
  });

  it("zeigt Anlegen-Aktionen per Klick-und-Halten auf der leeren Tabellenfläche", () => {
    render(
      <AreaCreateProvider grantedPermissions={["inventory.write"]}>
        <AppTable>
          <AppTableHeader>
            <TableRow>
              <AppTableHead>Artikel</AppTableHead>
            </TableRow>
          </AppTableHeader>
          <AppTableBody>
            <AppTableEmptyRow colSpan={1}>Keine Artikel</AppTableEmptyRow>
          </AppTableBody>
        </AppTable>
      </AreaCreateProvider>,
    );

    const emptyCopy = screen.getAllByText("Keine Artikel");
    fireEvent.contextMenu(emptyCopy[emptyCopy.length - 1]!);
    expect(screen.getByRole("menuitem", { name: "inventory.createArticle" })).toBeTruthy();
  });

  it("legt in BrowseDataTable-Karten ebenfalls über das Flächenmenü an", () => {
    render(
      <AreaCreateProvider grantedPermissions={["inventory.write"]}>
        <BrowseDataTable
          columns={[{ accessorKey: "name", header: "Name" }]}
          data={[{ name: "Portlandzement" }]}
        />
      </AreaCreateProvider>,
    );

    fireEvent.contextMenu(document.querySelector("[data-simplave-list-card]")!);
    expect(screen.getByRole("menuitem", { name: "inventory.createArticle" })).toBeTruthy();
  });
});
