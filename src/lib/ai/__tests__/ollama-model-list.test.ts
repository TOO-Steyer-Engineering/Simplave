import { describe, expect, it } from "vitest";

import {
  findMissingModels,
  hasOllamaModel,
  parseOpenAiModelIds,
} from "@/lib/ai/ollama-model-list";

describe("ollama-model-list", () => {
  it("liest Modell-IDs aus einer /v1/models-Antwort", () => {
    const payload = {
      object: "list",
      data: [
        { id: "qwen2.5:7b", object: "model" },
        { id: "qwen2.5vl:latest", object: "model" },
      ],
    };
    expect(parseOpenAiModelIds(payload)).toEqual(["qwen2.5:7b", "qwen2.5vl:latest"]);
  });

  it("bleibt bei unerwarteten Antworten leer statt zu werfen", () => {
    expect(parseOpenAiModelIds(null)).toEqual([]);
    expect(parseOpenAiModelIds("nope")).toEqual([]);
    expect(parseOpenAiModelIds({ data: "nope" })).toEqual([]);
    expect(parseOpenAiModelIds({ data: [null, {}, { id: 42 }, { id: "  " }] })).toEqual([]);
  });

  it("vergleicht Modellnamen unabhaengig vom :latest-Tag und der Schreibweise", () => {
    const available = ["qwen2.5:7b", "Qwen2.5VL:latest"];
    expect(hasOllamaModel(available, "qwen2.5:7b")).toBe(true);
    expect(hasOllamaModel(available, "qwen2.5vl")).toBe(true);
    expect(hasOllamaModel(available, "qwen2.5vl:latest")).toBe(true);
    expect(hasOllamaModel(available, "qwen2.5:3b")).toBe(false);
    expect(hasOllamaModel(available, "")).toBe(false);
  });

  it("meldet fehlende Modelle dedupliziert", () => {
    const available = ["qwen2.5:7b"];
    expect(findMissingModels(available, ["qwen2.5:7b", "qwen2.5vl"])).toEqual(["qwen2.5vl"]);
    // Text- und Vision-Modell koennen identisch konfiguriert sein.
    expect(findMissingModels(available, ["mistral", "mistral"])).toEqual(["mistral"]);
    expect(findMissingModels(available, ["qwen2.5:7b"])).toEqual([]);
  });
});
