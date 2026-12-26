/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { InventoryBarcodeScanner } from "@/components/inventory/InventoryBarcodeScanner";

describe("InventoryBarcodeScanner", () => {
  it("nimmt einen manuell eingegebenen Code an", () => {
    const onDetected = vi.fn();
    const onClose = vi.fn();

    render(
      <I18nProvider locale="de" messages={de}>
        <InventoryBarcodeScanner open onClose={onClose} onDetected={onDetected} />
      </I18nProvider>,
    );

    fireEvent.change(screen.getByLabelText(de.inventory.scanManualPlaceholder), {
      target: { value: "4012345678901" },
    });
    fireEvent.click(screen.getByRole("button", { name: de.inventory.scanManualApply }));

    expect(onDetected).toHaveBeenCalledWith("4012345678901");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("schließt über den Schließen-Knopf", () => {
    const onClose = vi.fn();
    render(
      <I18nProvider locale="de" messages={de}>
        <InventoryBarcodeScanner open onClose={onClose} onDetected={() => {}} />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: de.inventory.scanClose }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
