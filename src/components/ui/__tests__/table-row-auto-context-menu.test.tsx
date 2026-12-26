/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/i18n/useT", () => ({ useT: () => (key: string) => key }));

import { rowPlainText, rowPrimaryHref, TableRowAutoContextMenu } from "@/components/ui/table-row-auto-context-menu";

function Fixture({ prevent = false }: { prevent?: boolean }) {
  return (
    <>
      <table>
        <thead>
          <tr>
            <th>Nr.</th>
          </tr>
        </thead>
        <tbody>
          <tr data-testid="row" onContextMenu={prevent ? (e) => e.preventDefault() : undefined}>
            <td>
              <a href="/dashboard/finance/x/1">RE-1</a>
            </td>
            <td>Hotel Alpen</td>
          </tr>
        </tbody>
      </table>
      <TableRowAutoContextMenu />
    </>
  );
}

describe("TableRowAutoContextMenu", () => {
  it("öffnet bei Rechtsklick auf eine Zeile Öffnen, neuer Tab, Link und Zeile kopieren", () => {
    render(<Fixture />);
    fireEvent.contextMenu(screen.getByText("Hotel Alpen"));
    const items = Array.from(document.querySelectorAll("[data-auto-context-item]")).map((el) =>
      el.getAttribute("data-auto-context-item"),
    );
    expect(items).toEqual(["open", "open-tab", "copy-link", "copy-row"]);
    fireEvent.click(screen.getByText("contextMenu.auto.open"));
    expect(push).toHaveBeenCalledWith("/dashboard/finance/x/1");
  });

  it("bleibt still, wenn die Zeile ein eigenes Menü hat", () => {
    render(<Fixture prevent />);
    fireEvent.contextMenu(screen.getByText("Hotel Alpen"));
    expect(document.querySelector("[data-auto-context-menu]")).toBeNull();
  });

  it("ignoriert Kopfzeilen", () => {
    render(<Fixture />);
    fireEvent.contextMenu(screen.getByText("Nr."));
    expect(document.querySelector("[data-auto-context-menu]")).toBeNull();
  });

  it("liest Link und Zeilentext", () => {
    render(<Fixture />);
    const row = screen.getByTestId("row");
    expect(rowPrimaryHref(row)).toBe("/dashboard/finance/x/1");
    expect(rowPlainText(row)).toBe("RE-1\tHotel Alpen");
  });
});
