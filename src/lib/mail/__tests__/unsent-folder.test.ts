import { describe, expect, it } from "vitest";

import { isUnsentFolder, shortSendError, UNSENT_FOLDER_ID } from "@/lib/mail/unsent-folder";

describe("Nicht gesendet", () => {
  it("erkennt den virtuellen Ordner", () => {
    expect(isUnsentFolder(UNSENT_FOLDER_ID)).toBe(true);
    expect(isUnsentFolder("6b0c…")).toBe(false);
    expect(isUnsentFolder(null)).toBe(false);
  });

  it("zeigt bei Graph-Fehlern die Meldung statt JSON", () => {
    const error =
      'Graph send rejected: {"error":{"code":"ErrorMimeContentInvalidBase64String","message":"Invalid base64 string for MIME content."}}';
    expect(shortSendError(error)).toBe("Microsoft hat den Versand abgelehnt: Invalid base64 string for MIME content.");
  });

  it("kürzt andere Fehler auf eine Zeile", () => {
    expect(shortSendError("550 5.7.1\n  Relay denied")).toBe("550 5.7.1 Relay denied");
    expect(shortSendError("x".repeat(200), 20)).toHaveLength(20);
    expect(shortSendError(null)).toBe("");
  });
});
