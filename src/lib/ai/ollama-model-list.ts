/**
 * Auswertung der Modell-Liste eines OpenAI-kompatiblen Endpunkts
 * (`GET /v1/models`). Wird fuer den Verbindungstest genutzt — auch gegen einen
 * externen KI-Knoten, auf dem kein Docker-Zugriff moeglich ist.
 */

export function parseOpenAiModelIds(payload: unknown): string[] {
  if (!payload || typeof payload !== "object") return [];
  const data = (payload as { data?: unknown }).data;
  if (!Array.isArray(data)) return [];

  const ids: string[] = [];
  for (const entry of data) {
    if (!entry || typeof entry !== "object") continue;
    const id = (entry as { id?: unknown }).id;
    if (typeof id === "string" && id.trim()) ids.push(id.trim());
  }
  return ids;
}

/** Ollama listet Modelle mal mit, mal ohne expliziten `:latest`-Tag. */
function normalizeModelName(name: string): string {
  const lower = name.trim().toLowerCase();
  return lower.endsWith(":latest") ? lower.slice(0, -":latest".length) : lower;
}

export function hasOllamaModel(available: string[], wanted: string): boolean {
  const target = normalizeModelName(wanted);
  if (!target) return false;
  return available.some((name) => normalizeModelName(name) === target);
}

/** Konfigurierte Modelle, die auf dem Endpunkt fehlen (dedupliziert). */
export function findMissingModels(available: string[], wanted: string[]): string[] {
  const seen = new Set<string>();
  const missing: string[] = [];
  for (const name of wanted) {
    const trimmed = name.trim();
    if (!trimmed) continue;
    const key = normalizeModelName(trimmed);
    if (seen.has(key)) continue;
    seen.add(key);
    if (!hasOllamaModel(available, trimmed)) missing.push(trimmed);
  }
  return missing;
}
