/** @vitest-environment jsdom */

import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { ListBrowseToolbar } from "@/components/ui/list-browse-toolbar";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

function renderWithI18n(ui: ReactNode) {
  return render(
    <I18nProvider locale="de" messages={de}>
      {ui}
    </I18nProvider>,
  );
}

describe("ListBrowseToolbar barcode search", () => {
  it.each([
    "inventory-articles-search",
    "inventory-stock-search",
    "inventory-movements-search",
    "inventory-transfers-search",
    "inventory-counts-search",
    "inventory-reservations-search",
  ])("offsets barcode text past the scan icon for %s", (searchId) => {
    renderWithI18n(
      <ListBrowseToolbar
        placement="header"
        barcodeMode
        showSearch
        searchId={searchId}
        searchValue=""
        onSearchChange={() => {}}
      />,
    );

    const search = screen.getByRole("searchbox");
    const tokens = search.className.split(/\s+/);

    expect(search.getAttribute("id")).toBe(searchId);
    expect(tokens).toContain("pl-9");
    expect(tokens).not.toContain("px-2.5");
    expect(search.className).toMatch(/webkit-search-decoration/);
  });

  it("keeps the 28px header search height instead of stretching to min-h-8", () => {
    renderWithI18n(
      <ListBrowseToolbar
        placement="header"
        barcodeMode
        showSearch
        searchValue=""
        onSearchChange={() => {}}
      />,
    );

    const search = screen.getByRole("searchbox");
    const tokens = search.className.split(/\s+/);

    expect(tokens).toContain("h-7");
    expect(tokens).toContain("min-h-7");
    expect(tokens).not.toContain("min-h-8");
  });
});
