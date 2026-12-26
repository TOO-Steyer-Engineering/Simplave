/** @vitest-environment jsdom */

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ACCESS_MATRIX_ROWS } from "@/lib/permissions/access-matrix";
import { AccessBrowseTable } from "../AccessBrowseTable";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

const layout = {
  tableMinWidth: 800,
  colSpan: 4,
  visibleColumnIds: ["module", "read", "write", "manage"] as const,
  getWidth: () => 160,
  startResize: () => undefined,
};

describe("AccessBrowseTable tree", () => {
  it("zeigt Alltag als Gruppenzeile und E-Mail eingerückt", () => {
    render(
      <AccessBrowseTable
        rows={ACCESS_MATRIX_ROWS}
        accessRows={[]}
        emptyMessage="empty"
        pending={false}
        layout={layout as never}
        onToggleOverride={() => undefined}
      />,
    );

    expect(screen.getByText("nav.alltag")).toBeTruthy();
    const mailCell = screen.getByTestId("access-matrix-module-mail");
    expect(mailCell.getAttribute("data-indent")).toBe("1");
    const crmCell = screen.getByTestId("access-matrix-module-crm");
    expect(crmCell.getAttribute("data-indent")).toBe("0");
  });
});
