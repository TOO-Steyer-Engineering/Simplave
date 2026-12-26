import "server-only";

import { getAiRuntimeConfig, isInternalLlmHost } from "@/lib/ai/ai-config";

/**
 * Zentrale LLM-Anbindung fuer die Mail-KI: lokales Ollama via
 * OpenAI-kompatibler API. Egress-Guard wie /api/ai/chat — Anfragen
 * gehen ausschliesslich an interne Hosts (Datensouveraenitaet).
 */

const TIMEOUT_MS = 90_000;

export class MailAiUnavailableError extends Error {}

export async function callMailLlm(params: {
  system: string;
  user: string;
  /** JSON-Schema fuer strukturierte Antworten (response_format) */
  jsonSchema?: object;
  jsonSchemaName?: string;
  maxTokens?: number;
  temperature?: number;
}): Promise<string> {
  const config = await getAiRuntimeConfig();
  if (!config.enabled || !config.baseUrl) {
    throw new MailAiUnavailableError("Local LLM is not configured.");
  }
  if (!isInternalLlmHost(config.baseUrl)) {
    throw new MailAiUnavailableError("LLM host is not internal (egress guard).");
  }

  let response: Response;
  try {
    response = await fetch(`${config.baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(config.apiKey ? { authorization: `Bearer ${config.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: config.model ?? "llama3.1",
        messages: [
          { role: "system", content: params.system },
          { role: "user", content: params.user },
        ],
        max_tokens: params.maxTokens ?? 1200,
        temperature: params.temperature ?? 0.3,
        stream: false,
        ...(params.jsonSchema
          ? {
              response_format: {
                type: "json_schema",
                json_schema: {
                  name: params.jsonSchemaName ?? "mail_extract",
                  schema: params.jsonSchema,
                },
              },
            }
          : {}),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      throw new MailAiUnavailableError("LLM timeout");
    }
    throw new MailAiUnavailableError(error instanceof Error ? error.message : "LLM request failed");
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new MailAiUnavailableError(`LLM error ${response.status}: ${detail.slice(0, 300)}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) throw new MailAiUnavailableError("LLM returned empty response.");
  return content;
}
