/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  AppTable,
  AppTableBody,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
} from "@/components/ui/app-table";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { TableRow } from "@/components/ui/table";
import { LIST_TABLE_HEADER_SCROLL_SLOT } from "@/lib/ui/list-table-patterns";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

vi.stubGlobal("ResizeObserver", ResizeObserverStub);

describe("AppTable split-header scroll", () => {
  it("hides the header scrollbar via the shared slot and keeps only the body scroller", () => {
    const { container } = render(
      <ListBrowseTableSlot>
        <AppTable>
          <AppTableHeader>
            <TableRow>
              <AppTableHead>Name</AppTableHead>
            </TableRow>
          </AppTableHeader>
          <AppTableBody>
            <AppTableEmptyRow colSpan={1}>Keine Daten</AppTableEmptyRow>
          </AppTableBody>
        </AppTable>
      </ListBrowseTableSlot>,
    );

    const header = container.querySelector(`[data-slot="${LIST_TABLE_HEADER_SCROLL_SLOT}"]`);
    const body = container.querySelector('[data-slot="app-table-scroll"]');

    expect(header).not.toBeNull();
    expect(header?.className).toContain("overflow-x-auto");
    expect(body).not.toBeNull();
    expect(body?.className).toContain("overflow-x-auto");
    expect(body?.className).toContain("overflow-y-hidden");
    expect(body?.className).not.toContain("overflow-auto");
  });
});
