import { describe, expect, it } from "vitest";

import {
  DEFAULT_DOC_VLM_MODEL,
  inferDefaultVisionModel,
  looksVisionCapableModel,
} from "@/lib/ai/ai-config";

describe("looksVisionCapableModel", () => {
  it("erkennt glm-ocr als Doc-VLM", () => {
    expect(looksVisionCapableModel("glm-ocr")).toBe(true);
    expect(looksVisionCapableModel("glm-ocr:latest")).toBe(true);
  });

  it("erkennt klassische Vision-Modelle", () => {
    expect(looksVisionCapableModel("qwen2.5vl")).toBe(true);
    expect(looksVisionCapableModel("minicpm-v")).toBe(true);
  });

  it("lehnt Textmodelle ab", () => {
    expect(looksVisionCapableModel("qwen2.5:3b")).toBe(false);
  });
});

describe("inferDefaultVisionModel", () => {
  it("empfiehlt immer glm-ocr", () => {
    expect(inferDefaultVisionModel("qwen2.5:3b")).toBe(DEFAULT_DOC_VLM_MODEL);
    expect(DEFAULT_DOC_VLM_MODEL).toBe("glm-ocr");
  });
});
