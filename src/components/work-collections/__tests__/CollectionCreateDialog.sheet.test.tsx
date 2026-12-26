/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CollectionCreateDialog } from "@/components/work-collections/CollectionCreateDialog";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/app/(main)/dashboard/collections/actions", () => ({
  createCollection: vi.fn(),
}));

describe("CollectionCreateDialog", () => {
  it("öffnet als rechte Seitenleiste statt als Mittel-Modal", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <CollectionCreateDialog
          open
          onOpenChange={() => {}}
          projectOptions={[]}
          showProjectSelect={false}
        />
      </I18nProvider>,
    );

    const sheet = document.querySelector('[data-slot="sheet-content"]');
    expect(sheet).toBeTruthy();
    expect(sheet?.getAttribute("data-side")).toBe("right");
    expect(screen.getByRole("heading", { name: de.collections.create })).toBeTruthy();
    expect(document.querySelector(".form-dialog-shell")).toBeNull();
  });
});
