/**
 * Schlanker Client fuer ein lokal gehostetes LLM (Ollama/vLLM), OpenAI-kompatibel.
 *
 * SICHERHEIT:
 *   - `server-only`: darf niemals in Client-Bundles landen (kein Endpoint/Key im Browser).
 *   - Spricht ausschliesslich den intern konfigurierten Host an; ein Egress-Guard
 *     (isInternalLlmHost) verhindert versehentliche Cloud-Endpunkte.
 *   - Harter Timeout via AbortController.
 */

import "server-only";
import {
  getAiRuntimeConfig,
  isInternalLlmHost,
  looksVisionCapableModel,
  type AiRuntimeConfig,
} from "./ai-config";
import { AI_BRAND_NAME } from "./atlas-brand";

/** Multimodaler Content-Teil (OpenAI-kompatibel; Ollama/vLLM unterstützen beide das Format). */
export type LlmContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type LlmMessage = {
  role: "system" | "user" | "assistant";
  content: string | LlmContentPart[];
};

export type LlmGenerateInput = {
  system: string;
  prompt: string;
  /** 0 = deterministisch; Default niedrig fuer reproduzierbare Entwuerfe. */
  temperature?: number;
  maxTokens?: number;
  /** Kuerzeres Budget als config.timeoutMs (z. B. Intent-Klassifikator). Nie laenger als config. */
  timeoutMs?: number;
  /** "json": erzwingt JSON-Objekt-Antwort (OpenAI-kompatibles response_format). */
  responseFormat?: "json";
};

export type LlmGenerateResult = {
  text: string;
  model: string;
};

export class LocalLlmError extends Error {
  readonly code:
    | "disabled"
    | "not_internal_host"
    | "no_vision_model"
    | "model_not_found"
    | "timeout"
    | "http_error"
    | "empty_response"
    | "network";
  constructor(code: LocalLlmError["code"], message: string) {
    super(message);
    this.name = "LocalLlmError";
    this.code = code;
  }
}

async function callChatCompletions(
  config: AiRuntimeConfig,
  messages: LlmMessage[],
  input: Pick<LlmGenerateInput, "temperature" | "maxTokens" | "timeoutMs" | "responseFormat">,
  modelOverride?: string
): Promise<string> {
  const controller = new AbortController();
  const timeoutMs = input.timeoutMs ? Math.min(input.timeoutMs, config.timeoutMs) : config.timeoutMs;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${config.baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(config.apiKey ? { authorization: `Bearer ${config.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: modelOverride ?? config.model,
        messages,
        temperature: input.temperature ?? 0.2,
        max_tokens: input.maxTokens ?? 800,
        stream: false,
        ...(input.responseFormat === "json" ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: controller.signal,
      // Kein Caching, keine Wiederverwendung sensibler Antworten.
      cache: "no-store",
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      if (
        detail.includes("Multimodal data provided") ||
        detail.includes("does not support multimodal")
      ) {
        throw new LocalLlmError(
          "no_vision_model",
          "Das konfigurierte Modell unterstützt keine Bildauswertung. Optional Doc-VLM einrichten (z. B. glm-ocr).",
        );
      }
      const requestedModel = modelOverride ?? config.model;
      if (
        response.status === 404 &&
        (detail.includes("not found") || detail.includes("not_found"))
      ) {
        throw new LocalLlmError(
          "model_not_found",
          `Modell „${requestedModel}“ ist auf Ollama nicht installiert. Bitte ausführen: ollama pull ${requestedModel}`,
        );
      }
      throw new LocalLlmError(
        "http_error",
        `LLM antwortete mit HTTP ${response.status}${detail ? `: ${detail.slice(0, 300)}` : ""}`
      );
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content?.trim() ?? "";
    if (!text) {
      throw new LocalLlmError("empty_response", "LLM lieferte eine leere Antwort.");
    }
    return text;
  } catch (err) {
    if (err instanceof LocalLlmError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new LocalLlmError("timeout", `LLM-Anfrage nach ${timeoutMs} ms abgebrochen.`);
    }
    const message = err instanceof Error ? err.message : String(err);
    throw new LocalLlmError("network", `LLM nicht erreichbar: ${message}`);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Erzeugt eine Vervollstaendigung mit dem lokalen Modell. Wirft `LocalLlmError`,
 * wenn KI deaktiviert ist, der Host nicht intern ist oder das Modell nicht antwortet.
 */
export async function generateLocalCompletion(
  input: LlmGenerateInput
): Promise<LlmGenerateResult> {
  const config = await getAiRuntimeConfig();
  if (!config.enabled) {
    throw new LocalLlmError("disabled", `${AI_BRAND_NAME} ist nicht aktiviert (ERP_AI_ENABLED).`);
  }
  if (!isInternalLlmHost(config.baseUrl)) {
    throw new LocalLlmError(
      "not_internal_host",
      `KI-Basis-URL "${config.baseUrl}" ist kein interner Host. Egress wird verweigert.`
    );
  }

  const messages: LlmMessage[] = [
    { role: "system", content: input.system },
    { role: "user", content: input.prompt },
  ];
  const text = await callChatCompletions(config, messages, input);
  return { text, model: config.model };
}

export type LlmVisionInput = {
  system: string;
  prompt: string;
  /** Bilder als Data-URLs (data:image/jpeg;base64,…). Bleiben im internen Netz. */
  imageDataUrls: string[];
  temperature?: number;
  maxTokens?: number;
};

/**
 * Multimodale Vervollständigung mit dem lokalen Vision-Modell (Belegscan/OCR).
 * Nutzt `visionModel` aus der KI-Konfiguration (Fallback: Textmodell). Gleiche
 * Sicherheitsgarantien wie `generateLocalCompletion` (Egress-Guard, Timeout).
 */
export async function generateLocalVisionCompletion(
  input: LlmVisionInput
): Promise<LlmGenerateResult> {
  const config = await getAiRuntimeConfig();
  if (!config.enabled) {
    throw new LocalLlmError("disabled", `${AI_BRAND_NAME} ist nicht aktiviert (ERP_AI_ENABLED).`);
  }
  if (!isInternalLlmHost(config.baseUrl)) {
    throw new LocalLlmError(
      "not_internal_host",
      `KI-Basis-URL "${config.baseUrl}" ist kein interner Host. Egress wird verweigert.`
    );
  }

  if (!looksVisionCapableModel(config.visionModel)) {
    throw new LocalLlmError(
      "no_vision_model",
      `Doc-VLM „${config.visionModel}“ unterstützt keine Bilder. Bitte ai.visionModel auf ein Dokument-VLM setzen (z. B. glm-ocr).`,
    );
  }

  const content: LlmContentPart[] = [
    { type: "text", text: input.prompt },
    ...input.imageDataUrls.map((url) => ({
      type: "image_url" as const,
      image_url: { url },
    })),
  ];
  const messages: LlmMessage[] = [
    { role: "system", content: input.system },
    { role: "user", content },
  ];
  const text = await callChatCompletions(
    config,
    messages,
    { temperature: input.temperature ?? 0, maxTokens: input.maxTokens ?? 1500 },
    config.visionModel
  );
  return { text, model: config.visionModel };
}
