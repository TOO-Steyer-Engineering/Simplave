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

import { InventoryArticleCreateDialog } from "@/components/inventory/InventoryArticleCreateDialog";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/app/(main)/dashboard/inventory/articles/actions", () => ({
  createArticleCategoryAction: vi.fn(),
  createArticleAction: vi.fn(),
  updateArticleAction: vi.fn(),
}));

describe("InventoryArticleCreateDialog chrome", () => {
  it("füllt die Rest-Höhe mit Beschreibung und spannt Stammfelder voll", () => {
    render(
      <I18nProvider locale="de" messages={de}>
        <InventoryArticleCreateDialog
          open
          onOpenChange={() => {}}
          mode="create"
          categories={[]}
        />
      </I18nProvider>,
    );

    expect(document.querySelector(".form-dialog-shell")).toBeTruthy();
    expect(screen.getByText(de.inventory.createArticle)).toBeTruthy();

    const articleNumber = document.getElementById("article_number");
    const barcode = document.getElementById("barcode");
    const name = document.getElementById("name");
    const minStock = document.getElementById("min_stock_level");
    const description = document.getElementById("description");

    expect(articleNumber?.closest("label")?.className).toMatch(/lg:col-span-2/);
    expect(barcode?.closest("label")?.className).toMatch(/lg:col-span-2/);
    expect(name?.closest("label")?.className).toMatch(/lg:col-span-2/);
    expect(minStock?.closest("label")?.className).toMatch(/lg:col-span-2/);

    expect(articleNumber?.className).toMatch(/\bmin-h-8\b/);
    expect(articleNumber?.className).toMatch(/\bappearance-none\b/);
    expect(articleNumber?.className).toMatch(/\brounded-lg\b/);
    expect(articleNumber?.className).toContain("border-[color:var(--shell-border-strong)]");

    const gridScroll = articleNumber?.closest(".grid")?.parentElement;
    expect(gridScroll?.className).toMatch(/\bshrink-0\b/);
    expect(gridScroll?.className).not.toMatch(/\bflex-1\b/);
    expect(gridScroll?.className).toMatch(/\bp-1\b/);
    expect(gridScroll?.parentElement?.className).toMatch(/\boverflow-y-auto\b/);
    expect(gridScroll?.parentElement?.className.split(/\s+/)).not.toContain("p-1");

    expect(description?.tagName).toBe("TEXTAREA");
    expect(description?.className).toMatch(/field-sizing-fixed/);
    expect(description?.className).not.toMatch(/max-h-28/);
    expect(description?.className).toMatch(/flex-1/);
    expect(description?.getAttribute("name")).toBe("description");

    const fillSlot = description?.closest("label");
    expect(fillSlot?.className).toMatch(/\bflex-1\b/);
    expect(fillSlot?.parentElement?.className).toMatch(/\bflex-1\b/);
    expect(fillSlot?.parentElement?.className).toMatch(/\bmin-h-0\b/);
    expect(fillSlot?.parentElement?.className).toMatch(/\bp-1\b/);
  });
});
