/** @vitest-environment jsdom */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import de from "@/i18n/messages/de";
import { I18nProvider } from "@/i18n/I18nProvider";
import { ReceiptScanUploadDialog } from "../ReceiptScanUploadDialog";
import { createManualReceiptScanAction, uploadReceiptScanAction } from "../actions";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

vi.mock("../actions", () => ({
  answerReceiptScanAction: vi.fn(),
  classifyReceiptScanSceneAction: vi.fn(),
  confirmReceiptScanAction: vi.fn(),
  discardReceiptScanAction: vi.fn(),
  getReceiptScanAction: vi.fn(),
  retryReceiptScanAction: vi.fn(),
  switchReceiptScanToManualAction: vi.fn(),
  updateReceiptScanFieldsAction: vi.fn(),
  uploadReceiptScanAction: vi.fn(),
  createManualReceiptScanAction: vi.fn(),
  attachReceiptScanFileAction: vi.fn(),
}));

function renderDialog(aiEnabled = true) {
  render(
    <I18nProvider locale="de" messages={de}>
      <ReceiptScanUploadDialog open onOpenChange={() => undefined} aiEnabled={aiEnabled} />
    </I18nProvider>,
  );
}

describe("ReceiptScanUploadDialog Capture", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("öffnet rechts als Hug-Leiste mit drei Kacheln und Anschluss darunter", () => {
    renderDialog();
    const sheet = document.querySelector('[data-slot="sheet-content"]');
    expect(sheet?.getAttribute("data-side")).toBe("right");
    expect(sheet?.getAttribute("data-fit")).toBe("hug");
    expect(document.querySelector(".form-dialog-shell")).toBeNull();
    expect(sheet?.querySelector(".px-4.pb-6")).toBeTruthy();
    const ki = screen.getByRole("button", { name: "Mit KI auslesen" });
    const photo = screen.getByRole("button", { name: "Foto aufnehmen" });
    expect(ki.compareDocumentPosition(photo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Foto aufnehmen" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /^Zurück$/ })).toBeNull();
  });

  it("startet Manuell ohne Datei über den Link", async () => {
    vi.mocked(createManualReceiptScanAction).mockResolvedValue({
      ok: false,
      error: "insert_failed",
    });
    renderDialog();
    fireEvent.click(screen.getByRole("button", { name: "Felder selbst ausfüllen" }));
    fireEvent.click(screen.getByRole("button", { name: "Ohne Datei weiter" }));
    await waitFor(() => {
      expect(createManualReceiptScanAction).toHaveBeenCalledTimes(1);
    });
  });

  it("lädt nach Kamera-Fallback eine OCR-Foto-Datei hoch", async () => {
    vi.mocked(uploadReceiptScanAction).mockResolvedValue({
      ok: false,
      error: "invalid_type",
    });
    renderDialog();
    fireEvent.click(screen.getByRole("button", { name: "Mit OCR erfassen" }));
    fireEvent.click(screen.getByRole("button", { name: "Foto aufnehmen" }));
    const cameraInput = document.querySelector(
      'input[type="file"][capture="environment"]',
    ) as HTMLInputElement;
    const file = new File(["x"], "beleg.jpg", { type: "image/jpeg" });
    fireEvent.change(cameraInput, { target: { files: [file] } });
    await waitFor(() => {
      expect(uploadReceiptScanAction).toHaveBeenCalledTimes(1);
    });
    const formData = vi.mocked(uploadReceiptScanAction).mock.calls[0]?.[0] as FormData;
    expect(formData.get("method")).toBe("ocr");
  });

  it("lädt eine OCR-Datei sofort hoch, ohne Source-Seite", async () => {
    vi.mocked(uploadReceiptScanAction).mockResolvedValue({
      ok: false,
      error: "invalid_type",
    });
    renderDialog();
    fireEvent.click(screen.getByRole("button", { name: "Mit OCR erfassen" }));
    fireEvent.click(screen.getByRole("button", { name: "Datei auswählen" }));
    const fileInput = document.querySelector(
      'input[type="file"][accept*="pdf"]',
    ) as HTMLInputElement;
    const file = new File(["x"], "beleg.jpg", { type: "image/jpeg" });
    fireEvent.change(fileInput, { target: { files: [file] } });
    await waitFor(() => {
      expect(uploadReceiptScanAction).toHaveBeenCalledTimes(1);
    });
    const formData = vi.mocked(uploadReceiptScanAction).mock.calls[0]?.[0] as FormData;
    expect(formData.get("method")).toBe("ocr");
    expect(screen.getByRole("button", { name: "Mit OCR erfassen" })).toBeTruthy();
  });
});
