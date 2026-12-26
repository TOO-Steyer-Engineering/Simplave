/** @vitest-environment jsdom */

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BrowseHeaderPrimaryButton } from "@/components/ui/browse-header-primary-button";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));

describe("BrowseHeaderPrimaryButton mobile touch target", () => {
  it("zeigt auf Mobile nur das Plus-Icon in 32px", () => {
    render(
      <BrowseHeaderPrimaryButton label="Neuer Lead" shortLabel="Neu" />,
    );

    const button = screen.getByRole("button", { name: "Neuer Lead" });
    expect(button.className).toContain("h-[32px]");
    expect(button.className).toContain("min-h-[32px]");
    expect(button.className).toContain("w-[32px]");
    expect(button.getAttribute("data-keep-mobile-label")).toBeNull();
    expect(button.textContent).not.toMatch(/Neu/);
  });
});
