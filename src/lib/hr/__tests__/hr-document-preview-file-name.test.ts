import { describe, expect, it } from "vitest";
import { hrDocumentPreviewFileName } from "@/lib/hr/hr-document-preview-file-name";

describe("hrDocumentPreviewFileName", () => {
  it("nutzt die Dateiendung aus file_path statt title", () => {
    expect(hrDocumentPreviewFileName("Arbeitsvertrag", "tenant/emp/vertrag.pdf")).toBe(
      "vertrag.pdf",
    );
  });

  it("faellt auf title zurueck wenn file_path keinen basename hat", () => {
    expect(hrDocumentPreviewFileName("Notiz.pdf", "")).toBe("Notiz.pdf");
  });

  it("faellt auf title zurueck wenn file_path fehlt", () => {
    expect(hrDocumentPreviewFileName("Notiz.pdf", null)).toBe("Notiz.pdf");
  });
});
