/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

describe("SheetContent on mobile", () => {
  it("macht den Schließen-Button 32×32px wie CloseButton size-8", () => {
    render(
      <Sheet open>
        <SheetContent>
          <SheetTitle>Menü</SheetTitle>
        </SheetContent>
      </Sheet>,
    );

    const close = document.querySelector('[data-slot="sheet-close"]');
    expect(close).toBeTruthy();
    expect(close!.className).toContain("h-[32px]");
    expect(close!.className).toContain("min-w-[32px]");
    expect(close!.className).toContain("mobile-overlay-close");
    expect(close!.className).toContain("z-10");
    expect(close!.getAttribute("data-close-button")).not.toBeNull();
  });

  it("unterstützt linkes Handy-Drawer mit 70vw Breite", () => {
    render(
      <Sheet open>
        <SheetContent mobileLayout="drawer">
          <SheetTitle>Ordner</SheetTitle>
        </SheetContent>
      </Sheet>,
    );

    const content = document.querySelector('[data-slot="sheet-content"]');
    expect(content).toBeTruthy();
    expect(content!.className).toMatch(/\bw-\[70vw\]/);
    expect(content!.className).not.toMatch(/\binset-0\b/);
    expect(content!.className).not.toContain("h-dvh w-full");
    expect(content!.className).toContain("max-md:bg-[var(--shell-main-bg)]");

    const close = document.querySelector('[data-slot="sheet-close"]');
    expect(close?.className).toContain("mobile-overlay-close");
  });

  it("lässt dem Schließen-Button Platz neben dem Titel", () => {
    render(
      <Sheet open>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Menü</SheetTitle>
          </SheetHeader>
        </SheetContent>
      </Sheet>,
    );

    const header = document.querySelector('[data-slot="sheet-header"]');
    expect(header?.className).toContain("pr-14");
  });

  it("hält den Vollbild-Sheet-Inhalt in der Safe-Area", () => {
    render(
      <Sheet open>
        <SheetContent>
          <SheetTitle>Menü</SheetTitle>
        </SheetContent>
      </Sheet>,
    );

    const content = document.querySelector('[data-slot="sheet-content"]');
    expect(content?.className).toContain("mobile-overlay-safe");
  });

  it("ignoriert fit hug und bleibt Vollbild", () => {
    render(
      <Sheet open>
        <SheetContent fit="hug">
          <SheetTitle>Menü</SheetTitle>
        </SheetContent>
      </Sheet>,
    );

    const content = document.querySelector('[data-slot="sheet-content"]');
    expect(content?.getAttribute("data-fit")).toBe("hug");
    expect(content?.className).toContain("mobile-overlay-safe");
    expect(content?.className).toContain("h-dvh");
    expect(content?.className).not.toContain("max-h-[90dvh]");
    expect(content?.className).not.toContain("rounded-l-xl");
  });
});
