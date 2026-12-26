import { describe, expect, it } from "vitest";
import { supportAttachmentOpenMode } from "../support-attachment-open";

describe("supportAttachmentOpenMode", () => {
  it("öffnet Bilder im Chat-Popup, nicht im Office-Workspace", () => {
    expect(supportAttachmentOpenMode({ mimeType: "image/png", fileName: "screenshot.png" })).toBe(
      "preview",
    );
    expect(supportAttachmentOpenMode({ mimeType: "image/jpeg", fileName: "foto.jpg" })).toBe(
      "preview",
    );
    expect(supportAttachmentOpenMode({ fileName: "scan.webp" })).toBe("preview");
  });

  it("öffnet bekannte Dokumente ebenfalls als Vorschau", () => {
    expect(supportAttachmentOpenMode({ mimeType: "application/pdf", fileName: "brief.pdf" })).toBe(
      "preview",
    );
    expect(supportAttachmentOpenMode({ fileName: "notizen.docx" })).toBe("preview");
  });

  it("lädt unbekannte Dateien herunter statt ins Office zu navigieren", () => {
    expect(supportAttachmentOpenMode({ mimeType: "application/zip", fileName: "dump.zip" })).toBe(
      "download",
    );
  });
});
