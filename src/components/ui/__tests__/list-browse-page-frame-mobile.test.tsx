/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));

describe("ListBrowsePageFrame mobile scroll", () => {
  it("füllt die Restfläche, sperrt den Shell-Scroll und lässt die Liste innen laufen", () => {
    const { container } = render(
      <div data-shell-content-scroll>
        <ListBrowsePageFrame>Karten</ListBrowsePageFrame>
      </div>,
    );

    const scroll = container.querySelector("[data-shell-content-scroll]");
    expect(scroll?.getAttribute("data-browse-lock-scroll")).toBe("true");

    const frame = container.querySelector("[data-browse-page-frame]");
    expect(frame?.className).toContain("overflow-hidden");
    expect(frame?.className).toContain("flex-1");
    expect(frame?.className).toContain("max-h-full");
    expect(frame?.className).not.toContain("overflow-visible");
    expect(frame?.className).not.toContain("pb-8");
  });

  it("lässt den Shell-Scroller frei, wenn lockShellScroll false ist", () => {
    const { container } = render(
      <div data-shell-content-scroll>
        <ListBrowsePageFrame lockShellScroll={false}>Karten</ListBrowsePageFrame>
      </div>,
    );

    const scroll = container.querySelector("[data-shell-content-scroll]");
    expect(scroll?.getAttribute("data-browse-lock-scroll")).toBeNull();
  });

  it("macht den Tabellen-Slot zum Listen-Scroller unter Kopf und n/n", () => {
    const { container } = render(<ListBrowseTableSlot>Karten</ListBrowseTableSlot>);
    const slot = container.firstElementChild;
    expect(slot?.className).toContain("overflow-y-auto");
    expect(slot?.className).toContain("flex-1");
    expect(slot?.className).toContain("overscroll-none");
    expect(slot?.className).toContain("touch-pan-y");
  });
});
