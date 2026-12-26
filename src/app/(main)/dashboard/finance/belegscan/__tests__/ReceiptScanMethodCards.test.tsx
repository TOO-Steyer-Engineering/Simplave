/** @vitest-environment jsdom */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import type { ReceiptExtractionMethod } from "@/lib/finance/receipt-scan/types";
import { ReceiptScanMethodCards } from "../ReceiptScanMethodCards";

function renderCards(
  aiEnabled: boolean,
  selectedMethod: ReceiptExtractionMethod | null = "ai",
  handlers?: {
    onSelect?: (method: ReceiptExtractionMethod) => void;
    onTakePhoto?: (method: ReceiptExtractionMethod) => void;
    onChooseFile?: (method: ReceiptExtractionMethod) => void;
    onManualWithoutFile?: () => void;
  },
) {
  const onSelect = handlers?.onSelect ?? vi.fn<(method: ReceiptExtractionMethod) => void>();
  const onTakePhoto = handlers?.onTakePhoto ?? vi.fn<(method: ReceiptExtractionMethod) => void>();
  const onChooseFile = handlers?.onChooseFile ?? vi.fn<(method: ReceiptExtractionMethod) => void>();
  const onManualWithoutFile = handlers?.onManualWithoutFile ?? vi.fn<() => void>();
  render(
    <I18nProvider locale="de" messages={de}>
      <ReceiptScanMethodCards
        aiEnabled={aiEnabled}
        selectedMethod={selectedMethod}
        onSelect={onSelect}
        onTakePhoto={onTakePhoto}
        onChooseFile={onChooseFile}
        onManualWithoutFile={onManualWithoutFile}
      />
    </I18nProvider>,
  );
  return { onSelect, onTakePhoto, onChooseFile, onManualWithoutFile };
}

function following(a: Node, b: Node) {
  return Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
}

describe("ReceiptScanMethodCards", () => {
  it("zeigt drei Kacheln und danach den Anschluss mit je einem Foto- und Datei-Button", () => {
    renderCards(true);
    const ki = screen.getByRole("button", { name: "Mit KI auslesen" });
    const ocr = screen.getByRole("button", { name: "Mit OCR erfassen" });
    const manual = screen.getByRole("button", { name: "Felder selbst ausfüllen" });
    const photo = screen.getByRole("button", { name: "Foto aufnehmen" });
    const file = screen.getByRole("button", { name: "Datei auswählen" });
    expect(screen.getAllByRole("button", { name: "Foto aufnehmen" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Datei auswählen" })).toHaveLength(1);
    expect(following(ki, ocr)).toBe(true);
    expect(following(ocr, manual)).toBe(true);
    expect(following(manual, photo)).toBe(true);
    expect(following(photo, file)).toBe(true);
    expect(screen.queryByRole("button", { name: "Ohne Datei weiter" })).toBeNull();
  });

  it("nutzt die gewählte Kachel für den Anschluss und zeigt Ohne Datei nur bei Manuell", () => {
    const { onSelect, onTakePhoto, onChooseFile, onManualWithoutFile } = renderCards(
      true,
      "manual",
    );
    fireEvent.click(screen.getByRole("button", { name: "Mit OCR erfassen" }));
    expect(onSelect).toHaveBeenCalledWith("ocr");
    fireEvent.click(screen.getByRole("button", { name: "Foto aufnehmen" }));
    expect(onTakePhoto).toHaveBeenCalledWith("manual");
    fireEvent.click(screen.getByRole("button", { name: "Datei auswählen" }));
    expect(onChooseFile).toHaveBeenCalledWith("manual");
    fireEvent.click(screen.getByRole("button", { name: "Ohne Datei weiter" }));
    expect(onManualWithoutFile).toHaveBeenCalledTimes(1);
  });

  it("deaktiviert nur die KI-Kachel wenn Atlas aus ist", () => {
    renderCards(false, "ocr");
    expect(screen.getByRole("button", { name: "Mit KI auslesen" }).hasAttribute("disabled")).toBe(
      true,
    );
    expect(screen.getByRole("button", { name: "Mit OCR erfassen" }).hasAttribute("disabled")).toBe(
      false,
    );
    expect(screen.getByRole("button", { name: "Foto aufnehmen" }).hasAttribute("disabled")).toBe(
      false,
    );
  });
});
