/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AppTableContextRow } from "@/components/ui/list-table-row-context-menu";

describe("AppTableContextRow", () => {
  it("renders a plain row when no actions are provided", () => {
    render(
      <table>
        <tbody>
          <AppTableContextRow>
            <td>Row</td>
          </AppTableContextRow>
        </tbody>
      </table>,
    );

    expect(screen.getByText("Row")).toBeTruthy();
  });

  it("erlaubt Textmarkierung in der Zeile mit Kontextmenü", () => {
    render(
      <table>
        <tbody>
          <AppTableContextRow
            contextMenuActions={[{ id: "open", label: "Details öffnen", onSelect: vi.fn() }]}
          >
            <td>Row</td>
          </AppTableContextRow>
        </tbody>
      </table>,
    );

    const row = screen.getByText("Row").closest("tr");
    expect(row?.className).toMatch(/select-text/);
    expect(row?.className).not.toMatch(/select-none/);
  });

  it("shows context menu actions on right click", () => {
    const onOpen = vi.fn();

    render(
      <table>
        <tbody>
          <AppTableContextRow
            contextMenuActions={[
              { id: "open", label: "Details öffnen", onSelect: onOpen },
            ]}
          >
            <td>Row</td>
          </AppTableContextRow>
        </tbody>
      </table>,
    );

    fireEvent.contextMenu(screen.getByText("Row"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Details öffnen" }));

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("renders nested submenu actions", () => {
    const onChild = vi.fn();

    render(
      <table>
        <tbody>
          <AppTableContextRow
            contextMenuActions={[
              {
                id: "docs",
                label: "Dokumente",
                children: [{ id: "upload", label: "Hochladen", onSelect: onChild }],
              },
            ]}
          >
            <td>Row</td>
          </AppTableContextRow>
        </tbody>
      </table>,
    );

    fireEvent.contextMenu(screen.getByText("Row"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Dokumente" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Hochladen" }));

    expect(onChild).toHaveBeenCalledTimes(1);
  });
});
