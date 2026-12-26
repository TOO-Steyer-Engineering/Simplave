/**
 * Normalisierung und Pruefung der Ollama-Endpunkt-Eingabe aus der Setup-UI.
 *
 * Zwei Betriebsarten:
 * - `managed`: der von Simplave verwaltete Container `ai` auf demselben Host.
 * - `custom`:  ein separater KI-Knoten im LAN (siehe docs/ops/KI_KNOTEN_EINRICHTEN.md).
 */

import { isInternalLlmHost } from "@/lib/ai/ai-config";
import {
  isManagedOllamaBaseUrl,
  OLLAMA_MANAGED_CONFIG_URL,
} from "@/lib/ai/resolve-ollama-base-url";

export type AiEndpointMode = "managed" | "custom";

export type AiEndpointRejection = "invalid_url" | "unsupported_protocol" | "external_host";

export type AiEndpointResult =
  | { ok: true; value: string; mode: AiEndpointMode }
  | { ok: false; reason: AiEndpointRejection };

/**
 * Leere Eingabe und Standard-Endpunkte (`ai`/Loopback auf 11434) bedeuten
 * „verwalteter Container". Alles andere muss ein interner Host sein, damit
 * keine Geschaeftsdaten an einen Cloud-Endpunkt gehen koennen.
 */
export function normalizeAiEndpointInput(input: string): AiEndpointResult {
  const trimmed = input.trim().replace(/\/+$/, "");
  if (!trimmed || isManagedOllamaBaseUrl(trimmed)) {
    return { ok: true, value: OLLAMA_MANAGED_CONFIG_URL, mode: "managed" };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: "invalid_url" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, reason: "unsupported_protocol" };
  }
  if (!isInternalLlmHost(trimmed)) {
    return { ok: false, reason: "external_host" };
  }

  return { ok: true, value: trimmed, mode: "custom" };
}

export function aiEndpointMode(storedBaseUrl: string | null | undefined): AiEndpointMode {
  return isManagedOllamaBaseUrl(storedBaseUrl) ? "managed" : "custom";
}
