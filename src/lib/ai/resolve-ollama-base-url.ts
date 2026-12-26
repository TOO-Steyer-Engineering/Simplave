import { existsSync } from "node:fs";

import { getStackBindHost } from "@/lib/runtime/docker.server";

export const OLLAMA_CONTAINER_NAME = "ai";
export const OLLAMA_INTERNAL_PORT = 11434;

/** Gespeichert bei Auto-Installation – Hostname wird zur Laufzeit aufgeloest. */
export const OLLAMA_MANAGED_CONFIG_URL = "managed://ollama";

export const OLLAMA_INTERNAL_BASE_URL = `http://${OLLAMA_CONTAINER_NAME}:${OLLAMA_INTERNAL_PORT}`;

export function ollamaLoopbackBaseUrl(): string {
  return `http://${getStackBindHost()}:${OLLAMA_INTERNAL_PORT}`;
}

/**
 * True, wenn die App in einem Container laeuft (Docker/Kubernetes).
 * Dann ist der interne DNS-Name `ai` die richtige Ansprechadresse.
 */
export function isAppRunningInDocker(): boolean {
  if (process.env.EASYERP_IN_DOCKER === "1") return true;
  if (process.env.EASYERP_IN_DOCKER === "0") return false;
  try {
    return existsSync("/.dockerenv");
  } catch {
    return false;
  }
}

function normalizeBaseUrl(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

function parseOllamaUrl(url: string): { host: string; port: string } | null {
  try {
    const parsed = new URL(url);
    return {
      host: parsed.hostname.toLowerCase(),
      port: parsed.port || String(OLLAMA_INTERNAL_PORT),
    };
  } catch {
    return null;
  }
}

/**
 * Erkennt Standard-Ollama-Endpunkte, die automatisch an die Laufzeitumgebung
 * angepasst werden (Host-Prozess vs. App-Container).
 */
export function isManagedOllamaBaseUrl(baseUrl: string | null | undefined): boolean {
  const trimmed = normalizeBaseUrl(baseUrl ?? "");
  if (!trimmed || trimmed === OLLAMA_MANAGED_CONFIG_URL) return true;

  const parsed = parseOllamaUrl(trimmed);
  if (!parsed || parsed.port !== String(OLLAMA_INTERNAL_PORT)) return false;

  const { host } = parsed;
  return (
    host === OLLAMA_CONTAINER_NAME ||
    host === "127.0.0.1" ||
    host === "localhost" ||
    host === "::1"
  );
}

/**
 * Liefert die effektive Basis-URL fuer HTTP-Aufrufe an Ollama.
 * - App im Docker-Netz → http://ai:11434
 * - App auf dem Host → http://127.0.0.1:11434 (Loopback-Port-Mapping)
 * Benutzerdefinierte URLs (anderer Host/Port) bleiben unveraendert.
 */
export function resolveOllamaBaseUrl(storedBaseUrl: string | null | undefined): string {
  const stored = normalizeBaseUrl(storedBaseUrl ?? "");
  if (stored && !isManagedOllamaBaseUrl(stored)) {
    return stored;
  }
  return isAppRunningInDocker() ? OLLAMA_INTERNAL_BASE_URL : ollamaLoopbackBaseUrl();
}
