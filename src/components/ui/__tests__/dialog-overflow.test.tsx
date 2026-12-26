/** @vitest-environment jsdom */

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AlertDialog, AlertDialogContent, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { formDialogContentClass } from "@/lib/ui/dialog-form-patterns";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

vi.mock("@/i18n/useT", () => ({
  useT: () => (key: string) => key,
}));

describe("DialogContent overflow", () => {
  it("legt alle Popups als Flex-Spalte mit Höhengrenze und senkrechtem Scroll an", () => {
    render(
      <Dialog open>
        <DialogContent showFullscreenButton={false}>
          <DialogTitle>Hinweis</DialogTitle>
          <p>Langer Inhalt</p>
        </DialogContent>
      </Dialog>,
    );

    const content = document.querySelector('[data-slot="dialog-content"]');
    expect(content?.className).toMatch(/\bflex\b/);
    expect(content?.className).toMatch(/\bflex-col\b/);
    expect(content?.className).toMatch(/\bmin-h-0\b/);
    expect(content?.className).toMatch(/\boverflow-y-auto\b/);
    expect(content?.className).toMatch(/max-h-\[min\(90vh,720px\)\]/);
    expect(content?.className.split(/\s+/)).not.toContain("grid");
  });

  it("hält Form-Shells clippend, damit Header/Footer stehen und der Body scrollt", () => {
    render(
      <Dialog open>
        <DialogContent className={formDialogContentClass} showFullscreenButton={false}>
          <DialogTitle>Formular</DialogTitle>
        </DialogContent>
      </Dialog>,
    );

    const content = document.querySelector('[data-slot="dialog-content"]');
    expect(content?.className).toMatch(/\bflex\b/);
    expect(content?.className).toMatch(/\bflex-col\b/);
    expect(content?.className).toMatch(/\bmin-h-0\b/);
    expect(content?.className).toMatch(/\boverflow-hidden\b/);
  });
});

describe("AlertDialogContent overflow", () => {
  it("scrollt wenn der Inhalt die Viewport-Höhe überschreitet", () => {
    render(
      <AlertDialog open>
        <AlertDialogContent>
          <AlertDialogTitle>Bestätigen</AlertDialogTitle>
          <p>Langer Inhalt</p>
        </AlertDialogContent>
      </AlertDialog>,
    );

    const content = document.querySelector('[data-slot="alert-dialog-content"]');
    expect(content?.className).toMatch(/\bflex\b/);
    expect(content?.className).toMatch(/\bflex-col\b/);
    expect(content?.className).toMatch(/\bmin-h-0\b/);
    expect(content?.className).toMatch(/\boverflow-y-auto\b/);
    expect(content?.className).toMatch(/max-h-\[min\(90vh,720px\)\]/);
    expect(content?.className.split(/\s+/)).not.toContain("grid");
  });
});
