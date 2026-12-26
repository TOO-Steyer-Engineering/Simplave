import { describe, it, expect } from "vitest";
import {
  createRenderBlocker,
  createRenderWarning,
  createRenderError,
  hasBlockers,
  getBlockers,
  getWarnings,
  summarizeRenderResult,
  type RenderResult,
} from "./document-render-failures";

describe("createRenderBlocker", () => {
  it("creates a blocker", () => {
    const f = createRenderBlocker("no_template", "No template", "templates.printCheck.blockers.noTemplate");
    expect(f.severity).toBe("blocker");
    expect(f.type).toBe("no_template");
  });
});

describe("createRenderWarning", () => {
  it("creates a warning", () => {
    const f = createRenderWarning("variable_resolution_warning", "Missing var", "key");
    expect(f.severity).toBe("warning");
  });
});

describe("createRenderError", () => {
  it("creates an error", () => {
    const f = createRenderError("pdf_generation_error", "PDF failed", "key");
    expect(f.severity).toBe("error");
  });
});

describe("hasBlockers", () => {
  it("returns true when blockers present", () => {
    expect(hasBlockers([createRenderBlocker("no_template", "x", "k")])).toBe(true);
  });
  it("returns false when only warnings", () => {
    expect(hasBlockers([createRenderWarning("variable_resolution_warning", "x", "k")])).toBe(false);
  });
});

describe("getBlockers / getWarnings", () => {
  const failures = [
    createRenderBlocker("no_template", "x", "k"),
    createRenderWarning("variable_resolution_warning", "y", "k2"),
  ];
  it("filters blockers", () => expect(getBlockers(failures)).toHaveLength(1));
  it("filters warnings", () => expect(getWarnings(failures)).toHaveLength(1));
});

describe("summarizeRenderResult", () => {
  it("summarizes success", () => {
    const r: RenderResult = { success: true, data: null, failures: [], warnings: [] };
    expect(summarizeRenderResult(r)).toBe("Render OK");
  });
  it("summarizes success with warnings", () => {
    const r: RenderResult = { success: true, data: null, failures: [], warnings: ["w1"] };
    expect(summarizeRenderResult(r)).toContain("1 warnings");
  });
  it("summarizes blocked", () => {
    const r: RenderResult = {
      success: false, data: null,
      failures: [createRenderBlocker("no_template", "x", "k")],
      warnings: [],
    };
    expect(summarizeRenderResult(r)).toContain("1 blockers");
  });
});
