import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildWarmUpRequest,
  ollamaTuningEnvArgs,
  QWEN_MEDIUM,
  QWEN_SMALL,
  recommendOllamaKeepAlive,
  recommendOllamaModel,
} from "@/lib/ai/ollama-tuning";

const GiB = 1024 ** 3;

describe("ollama-tuning", () => {
  it("empfiehlt 3b auf 8 GB und 7b ab 16 GB", () => {
    expect(recommendOllamaModel(8 * GiB)).toBe(QWEN_SMALL);
    expect(recommendOllamaModel(12 * GiB)).toBe(QWEN_SMALL);
    expect(recommendOllamaModel(16 * GiB)).toBe(QWEN_MEDIUM);
    expect(recommendOllamaModel(32 * GiB)).toBe(QWEN_MEDIUM);
  });

  it("hält kurz warm auf kleinem RAM, länger auf großem", () => {
    expect(recommendOllamaKeepAlive(8 * GiB)).toBe("5m");
    expect(recommendOllamaKeepAlive(16 * GiB)).toBe("30m");
  });

  it("baut keep_alive- und single-model-Env-Args", () => {
    expect(ollamaTuningEnvArgs("30m")).toEqual([
      "-e",
      "OLLAMA_KEEP_ALIVE=30m",
      "-e",
      "OLLAMA_MAX_LOADED_MODELS=1",
    ]);
  });

  it("baut einen Warmup-Request gegen die native /api/generate-Route", () => {
    const req = buildWarmUpRequest("http://127.0.0.1:11434", "qwen2.5:7b", "30m");
    expect(req.url).toBe("http://127.0.0.1:11434/api/generate");
    expect(req.body).toEqual({ model: "qwen2.5:7b", prompt: "", keep_alive: "30m", stream: false });
  });
});

import { DEFAULT_OLLAMA_MODEL, SUGGESTED_OLLAMA_MODELS } from "@/lib/runtime/ollama-installer.server";

describe("suggested models", () => {
  it("schlägt qwen2.5-Instruct vor, kein coder-Modell", () => {
    expect([...SUGGESTED_OLLAMA_MODELS]).toEqual(["qwen2.5:7b", "qwen2.5:3b", "mistral"]);
    expect([...SUGGESTED_OLLAMA_MODELS].some((m) => m.includes("coder"))).toBe(false);
  });
  it("hat einen sicheren kleinen Default", () => {
    expect(DEFAULT_OLLAMA_MODEL).toBe("qwen2.5:3b");
  });
});

import { buildOllamaContainerRunArgs } from "@/lib/runtime/ollama-installer.server";

describe("container run args", () => {
  it("injiziert OLLAMA_KEEP_ALIVE mit dem übergebenen Wert", () => {
    const args = buildOllamaContainerRunArgs("30m");
    expect(args).toContain("OLLAMA_KEEP_ALIVE=30m");
    expect(args).toContain("OLLAMA_MAX_LOADED_MODELS=1");
    // Env-Flags müssen vor dem Image stehen.
    expect(args.indexOf("OLLAMA_KEEP_ALIVE=30m")).toBeLessThan(args.indexOf("ollama/ollama"));
  });
});

import { warmUpOllamaModel } from "@/lib/runtime/ollama-installer.server";

describe("warmUpOllamaModel", () => {
  const realFetch = globalThis.fetch;
  beforeEach(() => {
    globalThis.fetch = vi.fn(async () => new Response("{}", { status: 200 })) as typeof fetch;
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it("ruft /api/generate mit prompt='' und keep_alive auf", async () => {
    await warmUpOllamaModel("qwen2.5:7b");
    const call = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(String(call[0])).toContain("/api/generate");
    const body = JSON.parse((call[1] as RequestInit).body as string);
    expect(body).toMatchObject({ model: "qwen2.5:7b", prompt: "", stream: false });
    expect(typeof body.keep_alive).toBe("string");
  });
});
