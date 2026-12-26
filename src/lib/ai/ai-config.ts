/**
 * Konfiguration fuer den lokalen KI-Assistenten.
 *
 * Datensouveraenitaet: Es wird ausschliesslich ein lokal/intern gehostetes
 * Modell (Ollama/vLLM) angesprochen. Es duerfen keine Daten das interne Netz
 * verlassen — die Basis-URL muss daher auf einen internen Host zeigen.
 *
 * Quellpriorisierung analog zu src/lib/database/runtime.server.ts:
 *   Runtime-Config (data/runtime-config.json -> "ai") > Environment.
 */

import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  isManagedOllamaBaseUrl,
  ollamaLoopbackBaseUrl,
  resolveOllamaBaseUrl,
} from "@/lib/ai/resolve-ollama-base-url";
import { ensureOllamaLoopbackPort } from "@/lib/runtime/ollama-installer.server";

export type AiRuntimeConfig = {
  /** Globaler Schalter; deaktiviert per Default (sicherer Zustand). */
  enabled: boolean;
  /** Interne Basis-URL des lokalen LLM (OpenAI-kompatibel). */
  baseUrl: string;
  /** Modellname (z. B. "llama3.1", "qwen2.5"). */
  model: string;
  /**
   * Lightweight Doc-VLM fuer OCR-Fallback (z. B. "glm-ocr", ~2 GB).
   * Nur wenn Tesseract/pdfjs zu wenig Text liefern — nicht fuer Atlas-Chat.
   */
  visionModel: string;
  /** Optionaler Token fuer vLLM/Proxy mit Auth. Bei Ollama leer. */
  apiKey: string | null;
  /** Hard-Timeout pro Anfrage in Millisekunden. */
  timeoutMs: number;
};

const RUNTIME_CONFIG_PATH = path.join(process.cwd(), "data", "runtime-config.json");

const DEFAULT_MODEL = "qwen2.5:3b";
export const DEFAULT_DOC_VLM_MODEL = "glm-ocr";
const DEFAULT_VISION_MODEL = DEFAULT_DOC_VLM_MODEL;
const DEFAULT_TIMEOUT_MS = 60_000;

/** Erkennt dokument-/bildfaehige Modelle (Doc-VLM oder klassisches Vision-LLM). */
export function looksVisionCapableModel(model: string): boolean {
  const lower = model.toLowerCase();
  return (
    lower.includes("glm-ocr") ||
    lower.includes("glm_ocr") ||
    lower.includes("vl") ||
    lower.includes("vision") ||
    lower.includes("llava") ||
    lower.includes("minicpm-v") ||
    lower.includes("moondream") ||
    lower.includes("bakllava")
  );
}

/** Standard-Doc-VLM fuer OCR-Fallback (unabhaengig vom Textmodell). */
export function inferDefaultVisionModel(_model: string): string {
  return DEFAULT_DOC_VLM_MODEL;
}

let ollamaPortEnsurePromise: Promise<void> | null = null;

async function ensureManagedOllamaReachabilityOnce(
  enabled: boolean,
  rawBaseUrl: string,
): Promise<void> {
  if (!enabled || !isManagedOllamaBaseUrl(rawBaseUrl)) return;
  if (!ollamaPortEnsurePromise) {
    ollamaPortEnsurePromise = ensureOllamaLoopbackPort().catch(() => undefined);
  }
  await ollamaPortEnsurePromise;
}

type StoredAiConfig = {
  enabled?: boolean | null;
  baseUrl?: string | null;
  model?: string | null;
  visionModel?: string | null;
  apiKey?: string | null;
  timeoutMs?: number | null;
};

function normalizeString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseBooleanFlag(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    return v === "1" || v === "true" || v === "yes" || v === "on";
  }
  return false;
}

function parseTimeout(value: unknown): number | null {
  const n = typeof value === "string" ? Number.parseInt(value, 10) : typeof value === "number" ? value : NaN;
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.min(Math.max(Math.floor(n), 1_000), 300_000);
}

async function readStoredAiConfig(): Promise<StoredAiConfig> {
  if (!existsSync(RUNTIME_CONFIG_PATH)) return {};
  try {
    const raw = await readFile(RUNTIME_CONFIG_PATH, "utf8");
    const parsed = JSON.parse(raw) as { ai?: StoredAiConfig | null };
    return parsed && typeof parsed === "object" && parsed.ai && typeof parsed.ai === "object"
      ? parsed.ai
      : {};
  } catch {
    return {};
  }
}

function getEnvAiConfig(): StoredAiConfig {
  return {
    enabled: parseBooleanFlag(process.env.ERP_AI_ENABLED),
    baseUrl: normalizeString(process.env.ERP_AI_BASE_URL),
    model: normalizeString(process.env.ERP_AI_MODEL),
    visionModel: normalizeString(process.env.ERP_AI_VISION_MODEL),
    apiKey: normalizeString(process.env.ERP_AI_API_KEY),
    timeoutMs: parseTimeout(process.env.ERP_AI_TIMEOUT_MS),
  };
}

/**
 * Liefert die effektive KI-Konfiguration. Wirft nie — bei fehlender Konfiguration
 * ist `enabled = false`, sodass Aufrufer sicher abbrechen koennen.
 */
export async function getAiRuntimeConfig(): Promise<AiRuntimeConfig> {
  const stored = await readStoredAiConfig();
  const env = getEnvAiConfig();

  const enabled =
    stored.enabled === true || (stored.enabled == null && parseBooleanFlag(env.enabled));
  const rawBaseUrl =
    normalizeString(stored.baseUrl) ?? env.baseUrl ?? ollamaLoopbackBaseUrl();
  const model = normalizeString(stored.model) ?? env.model ?? DEFAULT_MODEL;
  const visionModel =
    normalizeString(stored.visionModel) ??
    env.visionModel ??
    inferDefaultVisionModel(model) ??
    model;
  const apiKey = normalizeString(stored.apiKey) ?? env.apiKey ?? null;
  const timeoutMs = parseTimeout(stored.timeoutMs) ?? env.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  await ensureManagedOllamaReachabilityOnce(enabled, rawBaseUrl);

  return {
    enabled,
    baseUrl: resolveOllamaBaseUrl(rawBaseUrl),
    model,
    visionModel,
    apiKey,
    timeoutMs,
  };
}

/**
 * Defensive Pruefung gegen unbeabsichtigten Egress: Nur lokale/private Hosts
 * sind erlaubt. Verhindert versehentliche Cloud-Endpunkte (z. B. *.googleapis.com).
 */
export function isInternalLlmHost(baseUrl: string): boolean {
  let host: string;
  try {
    host = new URL(baseUrl).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host === "127.0.0.1" || host === "::1") return true;
  // Container-/Service-Namen ohne Punkt (z. B. "ai", "ollama") sind interne DNS-Namen.
  if (!host.includes(".")) return true;
  // Private IPv4-Bereiche (RFC 1918) + Link-local.
  if (/^10\./.test(host)) return true;
  if (/^192\.168\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  if (/^169\.254\./.test(host)) return true;
  // *.internal / *.local (mDNS / interne Zonen).
  if (host.endsWith(".internal") || host.endsWith(".local")) return true;
  return false;
}
