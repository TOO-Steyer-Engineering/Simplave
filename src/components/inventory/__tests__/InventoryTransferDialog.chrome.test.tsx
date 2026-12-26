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

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { InventoryTransferDialog } from "@/components/inventory/InventoryTransferDialog";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/app/(main)/dashboard/inventory/articles/actions", () => ({
  transferStockAction: vi.fn(),
}));

describe("InventoryTransferDialog chrome", () => {
  it("gibt Von- und Nach-Lager denselben 32px-Chrome wie NativeSelect default", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <InventoryTransferDialog
          open
          onOpenChange={() => {}}
          articles={[]}
          warehouses={[{ id: "w1", code: "A", name: "Hauptlager", location: null, is_active: true, is_default: true }]}
        />
      </I18nProvider>,
    );

    for (const id of ["from_warehouse_id", "to_warehouse_id"]) {
      const select = document.getElementById(id);
      expect(select?.className).toMatch(/\bh-8\b/);
      expect(select?.className).toMatch(/\brounded-lg\b/);
      expect(select?.className).toContain("border-[color:var(--shell-border-strong)]");
    }
  });
});
