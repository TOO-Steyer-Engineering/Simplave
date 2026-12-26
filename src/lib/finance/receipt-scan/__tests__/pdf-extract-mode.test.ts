import { describe, expect, it } from "vitest";
import { choosePdfExtractionMode } from "../pdf-extract-mode";

describe("choosePdfExtractionMode", () => {
  it("nimmt Text-LLM bei ausreichender Textebene", () => {
    expect(choosePdfExtractionMode("x".repeat(20))).toBe("text");
    expect(choosePdfExtractionMode(`  ${"Rechnungstext ".repeat(3)}`)).toBe("text");
  });

  it("nimmt Render bei fehlender oder zu kurzer Textebene", () => {
    expect(choosePdfExtractionMode(null)).toBe("render");
    expect(choosePdfExtractionMode("")).toBe("render");
    expect(choosePdfExtractionMode("   kurz   ")).toBe("render");
    expect(choosePdfExtractionMode("1234567890123456789")).toBe("render");
  });
});
