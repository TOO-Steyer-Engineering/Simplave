/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => true,
}));

import { PinchZoomPane } from "../pinch-zoom-pane";

describe("PinchZoomPane", () => {
  it("markiert die Fläche für den Inhalts-Zoom", () => {
    const { container } = render(
      <PinchZoomPane>
        <p>Notiz</p>
      </PinchZoomPane>,
    );
    const pane = container.querySelector("[data-pinch-zoom-pane]");
    expect(pane).not.toBeNull();
    expect(pane?.getAttribute("data-pinch-scale")).toBe("1.00");
    expect(container.textContent).toContain("Notiz");
  });
});
