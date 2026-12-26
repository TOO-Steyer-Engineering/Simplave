/**
 * RAM-abhängige Empfehlungen für das lokale Ollama-Modell auf CPU-Büro-PCs.
 * App + DB-Docker + Ollama teilen sich den Speicher, daher konservative Schwellen.
 */

/** Instruct-Modelle (Q4). Klein = 8 GB-Boden, mittel = 16 GB-Empfehlung. */
export const QWEN_SMALL = "qwen2.5:3b";
export const QWEN_MEDIUM = "qwen2.5:7b";

/** Ab dieser Grenze gilt eine Maschine als „groß genug" für das 7B-Modell. */
const MEDIUM_RAM_THRESHOLD = 15 * 1024 ** 3;

export function recommendOllamaModel(totalMemBytes: number): string {
  return totalMemBytes >= MEDIUM_RAM_THRESHOLD ? QWEN_MEDIUM : QWEN_SMALL;
}

export function recommendOllamaKeepAlive(totalMemBytes: number): string {
  return totalMemBytes >= MEDIUM_RAM_THRESHOLD ? "30m" : "5m";
}

/**
 * Ein separater KI-Knoten teilt seinen Speicher mit nichts anderem. Dort haengt
 * das Warmhalten nicht am RAM des ERP-Servers, sondern darf grosszuegig sein.
 */
export const DEDICATED_NODE_KEEP_ALIVE = "30m";

/**
 * Docker-`-e`-Argumente zum Warmhalten. `OLLAMA_MAX_LOADED_MODELS=1` verhindert,
 * dass auf knappem RAM versehentlich mehrere Modelle gleichzeitig geladen werden.
 */
export function ollamaTuningEnvArgs(keepAlive: string): string[] {
  return ["-e", `OLLAMA_KEEP_ALIVE=${keepAlive}`, "-e", "OLLAMA_MAX_LOADED_MODELS=1"];
}

/** Preload-Request über Ollamas native API (lädt das Modell in den RAM). */
export function buildWarmUpRequest(
  baseUrl: string,
  model: string,
  keepAlive: string,
): { url: string; body: Record<string, unknown> } {
  return {
    url: `${baseUrl}/api/generate`,
    body: { model, prompt: "", keep_alive: keepAlive, stream: false },
  };
}
