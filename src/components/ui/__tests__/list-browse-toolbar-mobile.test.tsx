/** @vitest-environment jsdom */

import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { PageShellHeader } from "@/components/shell/PageShellHeader";
import { Button } from "@/components/ui/button";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseToolbar } from "@/components/ui/list-browse-toolbar";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));

const { nav } = vi.hoisted(() => ({ nav: { pathname: "/dashboard/tasks" } }));

vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
}));

vi.mock("@/components/shell/ShellHeaderInset", () => ({
  ShellHeaderInset: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/shell/ShellPageTitle", () => ({
  ShellPageTitle: ({ trailing }: { trailing?: React.ReactNode }) => (
    <div data-testid="shell-page-title">{trailing}</div>
  ),
}));

afterEach(() => {
  document.querySelectorAll(".browse-count-footer").forEach((el) => el.remove());
});

function IconStub() {
  return <svg aria-hidden />;
}

function renderWithI18n(ui: ReactNode) {
  return render(
    <I18nProvider locale="de" messages={de}>
      {ui}
    </I18nProvider>,
  );
}

describe("ListBrowseToolbar mobile layout", () => {
  it("blendet die Suche standardmäßig aus", () => {
    renderWithI18n(
      <ListBrowseToolbar
        placement="header"
        searchValue=""
        onSearchChange={() => {}}
      />,
    );

    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.queryByRole("button", { name: de.common.search })).toBeNull();
  });

  it("gibt der Suche auf Mobile volle Breite statt flex-1 neben Icons", () => {
    renderWithI18n(
      <ListBrowseToolbar
        placement="header"
        showSearch
        searchValue=""
        onSearchChange={() => {}}
        filtersActive
        onResetFilters={() => {}}
        leading={
          <>
            <Button type="button" size="icon-sm" aria-label="Export CSV">
              <IconStub />
            </Button>
            <Button type="button" size="icon-sm" aria-label="Export Excel">
              <IconStub />
            </Button>
          </>
        }
        toolbarEnd={
          <Button type="button" size="icon-sm" aria-label="Spalten">
            <IconStub />
          </Button>
        }
      />,
    );

    const search = screen.getByRole("searchbox");
    const searchWrapper = search.parentElement as HTMLElement;

    expect(search.className).toContain("w-full");
    expect(search.className).not.toContain("flex-1");
    expect(searchWrapper.className).toContain("w-full");
    expect(searchWrapper.className).not.toContain("flex-1");
  });

  it("verwendet auf Mobile 32px Icon-Buttons in der Header-Toolbar", () => {
    const { container } = renderWithI18n(
      <ListBrowseToolbar
        placement="header"
        searchValue=""
        onSearchChange={() => {}}
        filtersActive
        onResetFilters={() => {}}
        leading={
          <Button type="button" size="icon-sm" aria-label="Export CSV">
            <IconStub />
          </Button>
        }
        toolbarEnd={
          <Button type="button" size="icon-sm" aria-label="Spalten">
            <IconStub />
          </Button>
        }
      />,
    );

    const toolbar = container.firstElementChild as HTMLElement;
    const resetButton = screen.getByRole("button", { name: de.common.reset });
    const exportButton = screen.getByRole("button", { name: "Export CSV" });
    const columnsButton = screen.getByRole("button", { name: "Spalten" });

    expect(toolbar.className).toContain("[&_button:has(svg)]:!h-[32px]");
    expect(toolbar.contains(exportButton)).toBe(true);
    expect(toolbar.contains(columnsButton)).toBe(true);
    expect(resetButton.className).toContain("h-[32px]");
  });

  it("blendet die Suche hinter einem Icon ein und die übrigen Aktionen aus", () => {
    renderWithI18n(
      <ListBrowseToolbar
        placement="header"
        showSearch
        collapsibleSearch
        searchValue=""
        onSearchChange={() => {}}
        filtersActive
        onResetFilters={() => {}}
        leading={
          <Button type="button" size="icon-sm" aria-label="Export CSV">
            <IconStub />
          </Button>
        }
        toolbarEnd={
          <Button type="button" size="icon-sm" aria-label="Spalten">
            <IconStub />
          </Button>
        }
      />,
    );

    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.getByRole("button", { name: "Export CSV" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: de.common.search }));

    expect(screen.getByRole("searchbox")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Export CSV" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Spalten" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: de.common.back }));

    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.getByRole("button", { name: "Export CSV" })).toBeTruthy();
  });
});

describe("ListBrowsePageHeader mobile layout", () => {
  function mountBrowseFooter() {
    const footer = document.createElement("div");
    footer.className = "browse-count-footer";
    document.body.appendChild(footer);
    return footer;
  }

  it("hält Import/Filter/Export nicht in der Handy-Leiste, sondern in Filter & Export", async () => {
    nav.pathname = "/dashboard/hr/hr-core-employees";
    const footer = mountBrowseFooter();
    const { container } = renderWithI18n(
      <ListBrowsePageHeader
        title="Mitarbeiter"
        searchValue=""
        onSearchChange={() => {}}
        filtersActive
        onResetFilters={() => {}}
        trailing={
          <a
            href="/dashboard/hr/hr-core-employees/import"
            aria-label="Import öffnen"
          >
            <IconStub />
          </a>
        }
        exportActions={
          <a href="/export.csv" aria-label="CSV exportieren">
            <IconStub />
          </a>
        }
        toolbarEnd={
          <Button type="button" size="icon-sm" aria-label="Filtern">
            <IconStub />
          </Button>
        }
      />,
    );

    expect(container.querySelector("[data-mobile-browse-header]")).toBeNull();
    expect(container.querySelector("[data-mobile-first-chrome]")).toBeNull();
    expect(screen.queryByRole("link", { name: "Import öffnen" })).toBeNull();
    expect(screen.queryByRole("link", { name: "CSV exportieren" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Filtern" })).toBeNull();

    const tools = footer.querySelector("[data-browse-mobile-tools]");
    expect(tools).not.toBeNull();
    const menuButton = screen.getByRole("button", { name: de.common.filterAndExport });
    expect(footer.contains(menuButton)).toBe(true);

    fireEvent.click(menuButton);

    const importLink = await screen.findByRole("link", { name: "Import öffnen" });
    const csvLink = screen.getByRole("link", { name: "CSV exportieren" });
    const filterButton = screen.getByRole("button", { name: "Filtern" });
    const menu = document.querySelector("[data-browse-mobile-tools-menu]");
    expect(menu).not.toBeNull();
    expect(menu?.className).toContain("flex-col");
    expect(menu?.className).toContain("after:content-[attr(aria-label)]");
    expect(menu?.contains(importLink)).toBe(true);
    expect(menu?.contains(csvLink)).toBe(true);
    expect(menu?.contains(filterButton)).toBe(true);
    expect(screen.getByRole("button", { name: de.common.reset })).toBeTruthy();
  });

  it("hält ohne lokale Suche keine leere Toolbar-Zeile in der Handy-Leiste", () => {
    const footer = mountBrowseFooter();
    const { container } = renderWithI18n(
      <ListBrowsePageHeader
        title="Aufgaben"
        searchValue=""
        onSearchChange={() => {}}
        toolbarEnd={
          <Button type="button" size="sm">
            Liste
          </Button>
        }
      />,
    );

    expect(container.querySelector("[data-mobile-browse-header]")).toBeNull();
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(footer.querySelector("[data-browse-mobile-tools]")).not.toBeNull();
    expect(screen.getByRole("button", { name: de.common.filterAndExport })).toBeTruthy();
  });

  it("lässt die Toolbar nicht in die Handy-Leiste, wenn Zurück nötig ist", () => {
    nav.pathname = "/dashboard/hr/hr-core-employees/550e8400-e29b-41d4-a716-446655440000";
    const { container } = renderWithI18n(
      <ListBrowsePageHeader
        title="Aufgabe"
        searchValue=""
        onSearchChange={() => {}}
        toolbarEnd={
          <Button type="button" size="sm">
            Liste
          </Button>
        }
      />,
    );

    expect(container.querySelector("[data-mobile-first-chrome]")).toBeNull();
    expect(container.querySelector("[data-mobile-browse-header]")).toBeNull();
    expect(screen.queryByTestId("shell-page-title")).toBeNull();
    nav.pathname = "/dashboard/tasks";
  });
});

describe("PageShellHeader mobile browse header", () => {
  it("setzt Header-Icon-Buttons auf 32px und blendet Labels aus", () => {
    const { container } = render(
      <PageShellHeader
        title="Rechnungen"
        trailing={
          <div data-mobile-browse-header className="flex">
            <Button type="button" size="icon-sm" aria-label="Export">
              <IconStub />
            </Button>
          </div>
        }
      />,
    );

    const trailingWrapper = container.querySelector("[class*='sm:ml-auto']");
    expect(trailingWrapper).not.toBeNull();
    expect(trailingWrapper?.className).toContain("justify-end");
    expect(trailingWrapper?.className).toContain("w-[32px]");
    expect(trailingWrapper?.className).toContain("h-[32px]");
    expect(trailingWrapper?.className).toContain("text-[0px]");
    expect(trailingWrapper?.className).not.toContain("]:w-7");
  });
});
