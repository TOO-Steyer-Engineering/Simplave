/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DesignClient } from "@/app/(main)/settings/app/design/DesignClient";
import { I18nProvider } from "@/i18n/I18nProvider";
import de from "@/i18n/messages/de";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/app/(main)/company/branding/actions", () => ({
  saveCompanyThemeColors: vi.fn(async () => ({ ok: true })),
}));

vi.mock("@/components/save-state", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/save-state")>();
  return {
    ...actual,
    useSaveFeedback: () => ({
      showPersistSuccess: vi.fn(),
      showPersistError: vi.fn(),
      dismiss: vi.fn(),
    }),
  };
});

function renderDesign() {
  return render(
    <I18nProvider locale="de" messages={de}>
      <DesignClient initialBranding={null} />
    </I18nProvider>,
  );
}

describe("DesignClient shadcn controls", () => {
  it("nutzt RadioGroup-Karten und Switch statt nativer Choice-Cards", () => {
    renderDesign();

    expect(document.querySelector("[data-slot='radio-group']")).toBeTruthy();
    expect(document.querySelectorAll("[data-slot='radio-group-item']")).toHaveLength(3);
    expect(document.querySelector("[data-slot='switch']")).toBeTruthy();
    expect(document.querySelector("[data-slot='field-set']")).toBeTruthy();

    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(3);
    fireEvent.click(radios[0]);
    expect(radios[0].getAttribute("aria-checked")).toBe("true");

    const scrollbarSwitch = screen.getByRole("switch", {
      name: de.settings.design.scrollbars.enabled,
    });
    expect(scrollbarSwitch.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(scrollbarSwitch);
    expect(scrollbarSwitch.getAttribute("aria-checked")).toBe("false");
  });

  it("rendert Speichern als kompakten Button statt als volle Field-Zeile", () => {
    renderDesign();
    const save = screen.getByRole("button", { name: de.common.save });
    expect(save.getAttribute("data-slot")).toBe("button");
    expect(save.closest("[data-slot='field']")).toBeNull();
  });

  it("zeigt vier Farb-Picker inkl. Hintergrund mit Default-Shell-Grau", () => {
    renderDesign();
    expect(screen.getByText(de.company.branding.colors.background)).toBeTruthy();
    const colorInputs = document.querySelectorAll('input[type="color"]');
    expect(colorInputs).toHaveLength(4);
    const bg = colorInputs[3] as HTMLInputElement;
    expect(bg.value).toBe("#f2f2f3");
  });
});
