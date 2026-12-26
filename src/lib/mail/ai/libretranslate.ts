import { isInternalLlmHost } from "@/lib/ai/ai-config";
import { isAppRunningInDocker } from "@/lib/ai/resolve-ollama-base-url";
import { MailAiUnavailableError } from "@/lib/mail/ai/llm-call";
import { getStackBindHost } from "@/lib/runtime/docker.server";

export const LIBRETRANSLATE_CONTAINER_NAME = "easyerp-translate";
export const LIBRETRANSLATE_INTERNAL_PORT = 5000;
export const LIBRETRANSLATE_MANAGED_URL = "managed://libretranslate";
/** Trennzeichen, das Argos selten anfasst; Fallback auf Array wenn die Antwort es verliert. */
export const LIBRETRANSLATE_SEG_DELIM = "\n<<LT>>\n";
const TIMEOUT_MS = 120_000;
const DETECT_TIMEOUT_MS = 2_500;
const BATCH = 40;
const JOIN_MAX_CHARS = 12_000;

function mailAiUnavailable(message: string): MailAiUnavailableError {
  const error = new MailAiUnavailableError(message);
  error.name = MailAiUnavailableError.name;
  return error;
}

export function resolveLibreTranslateBaseUrl(stored?: string | null): string {
  const trimmed = (stored ?? "").trim().replace(/\/+$/u, "");
  if (trimmed && trimmed !== LIBRETRANSLATE_MANAGED_URL) {
    return trimmed;
  }
  if (isAppRunningInDocker()) {
    return `http://${LIBRETRANSLATE_CONTAINER_NAME}:${LIBRETRANSLATE_INTERNAL_PORT}`;
  }
  return `http://${getStackBindHost()}:${LIBRETRANSLATE_INTERNAL_PORT}`;
}

export function splitJoinedTranslation(translated: string, expected: number): string[] | null {
  if (expected <= 1) return [translated];
  const exact = translated.split(LIBRETRANSLATE_SEG_DELIM);
  if (exact.length === expected) return exact;
  const relaxed = translated.split(/\s*<<LT>>\s*/u);
  if (relaxed.length === expected) return relaxed;
  return null;
}

function packJoinGroups(texts: string[]): string[][] {
  const groups: string[][] = [];
  let current: string[] = [];
  let size = 0;
  for (const text of texts) {
    const extra = text.length + LIBRETRANSLATE_SEG_DELIM.length;
    if (current.length > 0 && size + extra > JOIN_MAX_CHARS) {
      groups.push(current);
      current = [];
      size = 0;
    }
    current.push(text);
    size += extra;
  }
  if (current.length > 0) groups.push(current);
  return groups;
}

export async function translateSegmentsWithLibreTranslate(params: {
  texts: string[];
  targetLang: string;
  sourceLang?: string;
  fetchImpl?: typeof fetch;
}): Promise<string[]> {
  if (params.texts.length === 0) return [];
  const baseUrl = resolveLibreTranslateBaseUrl(process.env.LIBRETRANSLATE_URL);
  if (!baseUrl) {
    throw mailAiUnavailable("Translate service is not configured.");
  }
  if (!isInternalLlmHost(baseUrl)) {
    throw mailAiUnavailable("Translate host is not internal (egress guard).");
  }
  const fetchImpl = params.fetchImpl ?? fetch;
  const targetLang = params.targetLang.toLowerCase();
  const sourceLang =
    params.sourceLang ?? (await detectSourceLang(fetchImpl, baseUrl, params.texts));
  if (sourceLang !== "auto" && sourceLang === targetLang) {
    return params.texts;
  }

  const out: string[] = [];
  for (const group of packJoinGroups(params.texts)) {
    out.push(...(await translateGroup(fetchImpl, baseUrl, group, targetLang, sourceLang)));
  }
  return out;
}

async function detectSourceLang(
  fetchImpl: typeof fetch,
  baseUrl: string,
  texts: string[],
): Promise<string> {
  const sample = texts.slice(0, 12).join(" ").slice(0, 1500).trim();
  if (!sample) return "auto";
  try {
    const response = await fetchImpl(`${baseUrl}/detect`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ q: sample }),
      signal: AbortSignal.timeout(DETECT_TIMEOUT_MS),
    });
    if (!response.ok) return "auto";
    const payload = (await response.json()) as unknown;
    const top = Array.isArray(payload) ? payload[0] : payload;
    if (!top || typeof top !== "object") return "auto";
    const language = String((top as { language?: unknown }).language ?? "")
      .split(/[-_]/u)[0]
      ?.toLowerCase();
    const confidence = Number((top as { confidence?: unknown }).confidence ?? 0);
    if (language && /^[a-z]{2}$/u.test(language) && confidence >= 0.4) return language;
  } catch {
    return "auto";
  }
  return "auto";
}

async function translateGroup(
  fetchImpl: typeof fetch,
  baseUrl: string,
  texts: string[],
  targetLang: string,
  sourceLang: string,
): Promise<string[]> {
  if (texts.length === 1) {
    return translateOneBatch(fetchImpl, baseUrl, texts, targetLang, sourceLang);
  }
  const joined = texts.join(LIBRETRANSLATE_SEG_DELIM);
  const raw = await translateOneBatch(fetchImpl, baseUrl, joined, targetLang, sourceLang);
  const split = splitJoinedTranslation(raw[0] ?? "", texts.length);
  if (split) return split;
  return translateOneBatch(fetchImpl, baseUrl, texts, targetLang, sourceLang);
}

async function translateOneBatch(
  fetchImpl: typeof fetch,
  baseUrl: string,
  texts: string[] | string,
  targetLang: string,
  sourceLang: string,
): Promise<string[]> {
  const query = typeof texts === "string" ? texts : texts;
  let response: Response;
  try {
    response = await fetchImpl(`${baseUrl}/translate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        q: query,
        source: sourceLang,
        target: targetLang,
        format: "text",
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      throw mailAiUnavailable("Translate timeout");
    }
    throw mailAiUnavailable("Translate service is not configured.");
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw mailAiUnavailable(`Translate error ${response.status}: ${detail.slice(0, 300)}`);
  }
  const payload = (await response.json()) as { translatedText?: unknown };
  const raw = payload.translatedText;
  if (typeof query === "string") {
    if (typeof raw === "string") return [raw];
    if (Array.isArray(raw) && raw.length === 1) return [String(raw[0] ?? "")];
    throw mailAiUnavailable("Translate returned unexpected payload.");
  }
  const items = Array.isArray(raw)
    ? raw.map((entry) => String(entry ?? ""))
    : typeof raw === "string" && query.length === 1
      ? [raw]
      : null;
  if (!items || items.length !== query.length) {
    throw mailAiUnavailable("Translate returned unexpected payload.");
  }
  return items;
}
