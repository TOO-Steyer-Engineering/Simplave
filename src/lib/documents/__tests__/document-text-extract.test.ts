import { describe, expect, it } from "vitest";

import { choosePdfExtractionMode } from "@/lib/finance/receipt-scan/pdf-extract-mode";
import { buildDocumentSummaryPrompt } from "@/lib/ai/prompts/document-summary";

describe("choosePdfExtractionMode (document pipeline)", () => {
  it("prefers text mode for digital PDF content", () => {
    expect(choosePdfExtractionMode("Rechnung RE-2026-001 Betrag 1.234,56 EUR")).toBe("text");
  });

  it("falls back to render for empty scans", () => {
    expect(choosePdfExtractionMode("")).toBe("render");
    expect(choosePdfExtractionMode("   ")).toBe("render");
  });
});

describe("buildDocumentSummaryPrompt", () => {
  it("includes user question and document text", () => {
    const { system, prompt } = buildDocumentSummaryPrompt({
      documentText: "Vertrag zwischen A und B.",
      fileName: "vertrag.pdf",
      userQuestion: "Welche Parteien?",
      extractMethod: "pdf_text",
    });
    expect(system).toContain("Atlas");
    expect(prompt).toContain("Welche Parteien?");
    expect(prompt).toContain("vertrag.pdf");
    expect(prompt).toContain("Vertrag zwischen A und B.");
  });
});
