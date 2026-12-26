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

import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { InventoryBarcodeColumnHeader } from "../InventoryBarcodeColumnHeader";

function renderWithI18n(ui: ReactNode) {
  return render(
    <I18nProvider locale="de" messages={de}>
      {ui}
    </I18nProvider>,
  );
}

describe("InventoryBarcodeColumnHeader", () => {
  it("zeigt Scan-Button neben dem Spaltentitel", () => {
    renderWithI18n(
      <InventoryBarcodeColumnHeader
        title="Artikelnr."
        value=""
        onChange={() => {}}
      />,
    );

    expect(screen.getByRole("button", { name: de.inventory.barcodeSearchPlaceholder })).toBeTruthy();
    expect(screen.getByText("Artikelnr.")).toBeTruthy();
  });

  it("fokussiert das Scanner-Feld beim Klick auf den Scan-Button", () => {
    renderWithI18n(
      <InventoryBarcodeColumnHeader
        title="Barcode"
        value=""
        onChange={() => {}}
      />,
    );

    const scanButton = screen.getByRole("button", { name: de.inventory.barcodeSearchPlaceholder });
    fireEvent.click(scanButton);

    const scanInput = document.querySelector('input[aria-hidden="true"]') as HTMLInputElement;
    expect(document.activeElement).toBe(scanInput);
  });

  it("normalisiert gescannte Eingabe", () => {
    const onChange = vi.fn();
    renderWithI18n(
      <InventoryBarcodeColumnHeader
        title="Artikelnr."
        value=""
        onChange={onChange}
      />,
    );

    const scanInput = document.querySelector('input[aria-hidden="true"]') as HTMLInputElement;
    fireEvent.change(scanInput, { target: { value: " 4012345678901  " } });
    expect(onChange).toHaveBeenCalledWith("4012345678901");
  });
});
