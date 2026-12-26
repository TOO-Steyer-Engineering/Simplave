/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetFooter, SheetTitle } from "@/components/ui/sheet";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

describe("Footer-Primärbutton", () => {
  it("färbt Speichern in der Sheet-Leiste mit der Themefarbe, Abbrechen bleibt Outline", () => {
    render(
      <Sheet open>
        <SheetContent>
          <SheetTitle>Neuer Termin</SheetTitle>
          <SheetFooter>
            <Button variant="outline">Abbrechen</Button>
            <Button>Speichern</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>,
    );

    expect(document.querySelector('[data-slot="sheet-content"]')?.className).toContain(
      "bg-white",
    );
    expect(screen.getByRole("button", { name: "Speichern" }).className).toContain(
      "bg-[var(--theme-button-primary-bg)]",
    );
    expect(screen.getByRole("button", { name: "Abbrechen" }).className).toContain(
      "bg-transparent",
    );
  });
});
