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

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { HrAssetCreateDialog } from "@/components/hr/HrAssetCreateDialog";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: () => null,
}));

vi.mock("@/app/(main)/dashboard/inventory/assets/actions", () => ({
  createAssetAction: vi.fn(),
  createAssetCategoryAction: vi.fn(),
  updateAssetAction: vi.fn(),
}));

describe("HrAssetCreateDialog chrome", () => {
  it("füllt die Rest-Höhe mit Beschreibung und spannt Stammfelder voll", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <HrAssetCreateDialog
          open
          onOpenChange={() => {}}
          mode="create"
          categories={[]}
        />
      </I18nProvider>,
    );

    expect(document.querySelector(".form-dialog-shell")).toBeTruthy();
    expect(screen.getByText(de.dashboard.personnel.hrCore.assets.newAsset)).toBeTruthy();

    const assetNumber = document.getElementById("asset_number");
    const name = document.getElementById("name");
    const quantity = document.getElementById("quantity");
    const purchasePrice = document.getElementById("purchase_price");
    const description = document.getElementById("description");

    expect(assetNumber?.closest("label")?.className).toMatch(/lg:col-span-2/);
    expect(name?.closest("label")?.className).toMatch(/lg:col-span-2/);
    expect(quantity?.closest("label")?.className).toMatch(/lg:col-span-2/);
    expect(purchasePrice?.closest("label")?.className).toMatch(/lg:col-span-2/);

    expect(assetNumber?.className).toMatch(/\bmin-h-8\b/);
    expect(assetNumber?.className).toMatch(/\bappearance-none\b/);
    expect(assetNumber?.className).toMatch(/\brounded-lg\b/);
    expect(assetNumber?.className).toContain("border-[color:var(--shell-border-strong)]");

    expect(description?.tagName).toBe("TEXTAREA");
    expect(description?.className).toMatch(/field-sizing-fixed/);
    expect(description?.className).not.toMatch(/max-h-28/);
    expect(description?.className).toMatch(/flex-1/);
    expect(description?.getAttribute("name")).toBe("description");

    const fillSlot = description?.closest("label");
    expect(fillSlot?.className).toMatch(/\bflex-1\b/);
    expect(fillSlot?.parentElement?.className).toMatch(/\bflex-1\b/);
  });
});
