/** @vitest-environment jsdom */

import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { FinanceBrowsePageHintButton } from "@/components/finance/FinanceBrowsePageHintButton";
import { FinanceListCsvExportActions } from "@/components/finance/FinanceListCsvExportActions";
import { ListBrowseFiltersPopover } from "@/components/ui/list-browse-filters-popover";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));

vi.mock("@/components/shell/ShellPageTitle", () => ({
  ShellPageTitle: ({ trailing }: { trailing?: React.ReactNode }) => (
    <div data-testid="shell-page-title">{trailing}</div>
  ),
}));

afterEach(() => {
  document.querySelectorAll(".browse-count-footer").forEach((el) => el.remove());
});

function renderWithI18n(ui: ReactNode) {
  return render(
    <I18nProvider locale="de" messages={de}>
      {ui}
    </I18nProvider>,
  );
}

function mountBrowseFooter() {
  const footer = document.createElement("div");
  footer.className = "browse-count-footer";
  document.body.appendChild(footer);
  return footer;
}

async function openToolsMenu() {
  fireEvent.click(screen.getByRole("button", { name: de.common.filterAndExport }));
  return screen.findByRole("button", { name: de.common.reset });
}

describe("Handy Filter & Export — eine Ebene", () => {
  it("zeigt Atlas-Hinweis, Filterfelder und Export-Text direkt im Menü", async () => {
    mountBrowseFooter();
    const atlasTitle = de.dashboard.aiAssistant.dunning.title;
    const atlasBody = de.dashboard.aiAssistant.dunning.description;
    const filterTitle = de.finance.documentsHub.documentListFiltersTitle;

    renderWithI18n(
      <ListBrowsePageHeader
        title="Mahnungen"
        searchValue=""
        onSearchChange={() => {}}
        filtersActive
        onResetFilters={() => {}}
        toolbarEnd={
          <>
            <FinanceBrowsePageHintButton title={atlasTitle} body={atlasBody} />
            <ListBrowseFiltersPopover
              title={filterTitle}
              intro="Filter Status und Gegenpartei — ergänzt zur Suche in der Toolbar."
              filtersActive
              fields={[
                {
                  id: "status",
                  label: de.common.status,
                  value: "",
                  onChange: () => {},
                  options: [
                    { value: "", label: de.projects.list.statusAll },
                    { value: "DRAFT", label: "Entwurf" },
                  ],
                },
                {
                  type: "text",
                  id: "id",
                  label: de.common.id,
                  value: "",
                  onChange: () => {},
                },
              ]}
            />
          </>
        }
        exportActions={
          <FinanceListCsvExportActions
            csvHref="/export.csv"
            excelHref="/export.xlsx"
            csvLabel="CSV exportieren"
            excelLabel="Excel exportieren"
            intro="Listenexport"
          />
        }
      />,
    );

    await openToolsMenu();

    const menu = document.querySelector("[data-browse-mobile-tools-menu]");
    expect(menu).not.toBeNull();

    expect(menu?.querySelector('[data-slot="hover-card-trigger"]')).toBeNull();
    expect(menu?.querySelector('[data-slot="popover-trigger"]')).toBeNull();
    expect(menu?.textContent).toContain(atlasTitle);
    expect(menu?.textContent).toContain(atlasBody);
    expect(menu?.textContent).toContain(filterTitle);
    expect(menu?.textContent).toContain(de.common.status);
    expect(menu?.querySelector("select")).not.toBeNull();
    expect(menu?.querySelector('input[type="search"]')).not.toBeNull();

    const csv = screen.getByRole("button", { name: "CSV exportieren" });
    const excel = screen.getByRole("button", { name: "Excel exportieren" });
    expect(menu?.contains(csv)).toBe(true);
    expect(menu?.contains(excel)).toBe(true);
    expect(csv.textContent).toContain("CSV exportieren");
    expect(excel.textContent).toContain("Excel exportieren");
  });
});
