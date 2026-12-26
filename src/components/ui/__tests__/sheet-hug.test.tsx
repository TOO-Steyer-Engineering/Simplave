/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

function classOfContent() {
  return document.querySelector('[data-slot="sheet-content"]')?.className ?? "";
}

describe("SheetContent hug on desktop", () => {
  it("bleibt vollhoch ohne fit", () => {
    render(
      <Sheet open>
        <SheetContent>
          <SheetTitle>Menü</SheetTitle>
        </SheetContent>
      </Sheet>,
    );

    const content = document.querySelector('[data-slot="sheet-content"]');
    expect(content?.getAttribute("data-fit")).toBe("full");
    expect(classOfContent()).toContain("data-[side=right]:inset-y-0");
    expect(classOfContent()).toContain("data-[side=right]:h-full");
    expect(classOfContent()).not.toContain("rounded-l-xl");
    expect(classOfContent()).not.toContain("max-h-[90dvh]");
  });

  it("dockt hug rechts bündig, höhenbegrenzt, Radius nur links", () => {
    render(
      <Sheet open>
        <SheetContent fit="hug">
          <SheetTitle>Peek</SheetTitle>
        </SheetContent>
      </Sheet>,
    );

    const content = document.querySelector('[data-slot="sheet-content"]');
    expect(content?.getAttribute("data-fit")).toBe("hug");
    const cls = classOfContent();
    expect(cls).toContain("max-h-[90dvh]");
    expect(cls).toContain("bg-white");
    expect(cls).toContain("rounded-l-xl");
    expect(cls).toContain("rounded-r-none");
    expect(cls).toContain("-translate-y-1/2");
    expect(cls).toContain("data-starting-style:-translate-y-1/2");
    expect(cls).toContain("data-ending-style:-translate-y-1/2");
    expect(cls).not.toContain("data-[side=right]:inset-y-0");
    expect(cls).not.toContain("data-[side=right]:h-full");
  });

  it("behandelt hug auf der linken Seite wie full", () => {
    render(
      <Sheet open>
        <SheetContent fit="hug" side="left">
          <SheetTitle>Nav</SheetTitle>
        </SheetContent>
      </Sheet>,
    );

    const cls = classOfContent();
    expect(cls).toContain("data-[side=left]:inset-y-0");
    expect(cls).toContain("data-[side=left]:h-full");
    expect(cls).not.toContain("rounded-l-xl");
    expect(cls).not.toContain("max-h-[90dvh]");
  });
});
