/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { SheetTitle } from "@/components/ui/sheet";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

describe("CreateSideSheet", () => {
  it("öffnet rechts als Hug-Leiste wie Aufgabe anlegen", () => {
    render(
      <CreateSideSheet open onOpenChange={() => {}}>
        <SheetTitle>Neu</SheetTitle>
      </CreateSideSheet>,
    );

    const content = document.querySelector('[data-slot="sheet-content"]');
    expect(content?.getAttribute("data-side")).toBe("right");
    expect(content?.getAttribute("data-fit")).toBe("hug");
    expect(content?.className).toContain("sm:max-w-xl");
    expect(content?.className).not.toContain("data-[side=right]:sm:max-w-sm");
  });
});
