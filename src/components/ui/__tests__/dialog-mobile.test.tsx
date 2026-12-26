/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { formDialogContentClass } from "@/lib/ui/dialog-form-patterns";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

describe("DialogContent on mobile", () => {
  it("renders fullscreen inset-0 sheet, not centered max-w-lg modal", () => {
    render(
      <Dialog open>
        <DialogContent className={formDialogContentClass} showFullscreenButton={false}>
          <DialogTitle>Create</DialogTitle>
        </DialogContent>
      </Dialog>,
    );

    const content = document.querySelector('[data-slot="dialog-content"]');
    expect(content).toBeTruthy();

    const className = content!.className;

    expect(className).toMatch(/\binset-0\b/);
    expect(className).not.toMatch(/\bmax-w-lg\b/);
    expect(className).not.toMatch(/-translate-x-1\/2/);
    expect(className).not.toMatch(/top-1\/2/);
  });

  it("does not render expand button on mobile (already fullscreen)", () => {
    render(
      <Dialog open>
        <DialogContent className={formDialogContentClass}>
          <DialogTitle>Create</DialogTitle>
        </DialogContent>
      </Dialog>,
    );

    const expandButton = document.querySelector(
      '[aria-label="common.dialogExpandFullscreen"]',
    );
    expect(expandButton).toBeNull();

    const content = document.querySelector('[data-slot="dialog-content"]');
    expect(content!.className).toMatch(/\binset-0\b/);
    expect(content!.className).not.toMatch(/\btop-1\/2\b/);
  });

  it("macht den Schließen-Button 32×32px wie CloseButton size-8", () => {
    render(
      <Dialog open>
        <DialogContent className={formDialogContentClass} showFullscreenButton={false}>
          <DialogTitle>Create</DialogTitle>
        </DialogContent>
      </Dialog>,
    );

    const close = document.querySelector('[data-slot="dialog-close"]');
    expect(close).toBeTruthy();
    expect(close!.className).toContain("h-[32px]");
    expect(close!.className).toContain("min-w-[32px]");
    expect(close!.getAttribute("data-close-button")).not.toBeNull();
  });

  it("rückt Vollbild-Dialog und Schließen-Leiste unter die iPhone-Safe-Area", () => {
    render(
      <Dialog open>
        <DialogContent className={formDialogContentClass} showFullscreenButton={false}>
          <DialogTitle>Create</DialogTitle>
        </DialogContent>
      </Dialog>,
    );

    const content = document.querySelector('[data-slot="dialog-content"]');
    expect(content!.className).toContain("mobile-overlay-safe");

    const actions = content!.querySelector(".absolute");
    expect(actions?.className).toContain("mobile-overlay-close");
  });

  it("unterstützt zentriertes Handy-Popup statt Vollbild", () => {
    render(
      <Dialog open>
        <DialogContent mobileLayout="centered" showFullscreenButton={false}>
          <DialogTitle>Calendar</DialogTitle>
        </DialogContent>
      </Dialog>,
    );

    const content = document.querySelector('[data-slot="dialog-content"]');
    expect(content).toBeTruthy();
    const className = content!.className;

    expect(className).toMatch(/\btop-1\/2\b/);
    expect(className).toMatch(/-translate-x-1\/2/);
    expect(className).not.toMatch(/\binset-0\b/);
    expect(className).not.toContain("mobile-overlay-safe");

    const close = document.querySelector('[data-slot="dialog-close"]');
    expect(close?.getAttribute("data-close-button")).not.toBeNull();
  });

  it("hält Dialog-Aktionen in einer Zeile statt gestapelt", () => {
    render(
      <Dialog open>
        <DialogContent className={formDialogContentClass} showFullscreenButton={false}>
          <DialogTitle>Create</DialogTitle>
          <DialogFooter>
            <Button variant="outline">Cancel</Button>
            <Button>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>,
    );

    const footer = document.querySelector('[data-slot="dialog-footer"]');
    expect(footer).toBeTruthy();
    expect(footer!.className).toContain("flex-row");
    expect(footer!.className).toContain("flex-nowrap");
    expect(footer!.className).toContain("justify-end");
    expect(footer!.className).toContain("[&>[data-slot=button]]:h-[32px]");
    expect(footer!.className).toContain("[&>[data-slot=button]]:min-h-[32px]");
    expect(footer!.className).toContain("[&>[data-slot=button]]:min-w-0");
    expect(footer!.className).not.toContain("[&>button]:flex-1");
    expect(footer!.className).not.toContain("flex-col-reverse");
  });

  it("zieht den Footer auf dem Handy über das Overlay-Padding auf volle Breite", () => {
    render(
      <Dialog open>
        <DialogContent className={formDialogContentClass} showFullscreenButton={false}>
          <DialogTitle>Lieferschein</DialogTitle>
          <DialogFooter bleed={false}>
            <Button>Schließen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>,
    );

    const footer = document.querySelector('[data-slot="dialog-footer"]');
    expect(footer).toBeTruthy();
    expect(footer!.className).toContain("mobile-overlay-footer-flush");
    expect(footer!.className).toContain("max-md:rounded-none");
  });
});
