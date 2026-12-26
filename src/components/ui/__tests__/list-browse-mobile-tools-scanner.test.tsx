/** @vitest-environment jsdom */

import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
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

describe("Handy Scanner neben Filter & Export", () => {
  it("setzt den Scanner-Button links von Filter & Export", () => {
    const footer = mountBrowseFooter();
    renderWithI18n(
      <ListBrowsePageHeader
        title="Lagerbestände"
        searchValue=""
        onSearchChange={() => {}}
        barcodeMode
        filtersActive
        onResetFilters={() => {}}
      />,
    );

    const tools = footer.querySelector("[data-browse-mobile-tools]");
    expect(tools).not.toBeNull();
    const scanner = screen.getByRole("button", { name: de.inventory.scanButton });
    const filter = screen.getByRole("button", { name: de.common.filterAndExport });
    expect(tools?.contains(scanner)).toBe(true);
    expect(tools?.contains(filter)).toBe(true);
    expect(
      scanner.compareDocumentPosition(filter) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});
