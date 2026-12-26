import "server-only";

import { getAiRuntimeConfig } from "@/lib/ai/ai-config";
import type { AtlasClassifiedIntent } from "@/lib/ai/atlas-intent-types";
import { mapLlmPayloadToIntent } from "@/lib/ai/atlas-intent-map";
import { generateLocalCompletion, LocalLlmError } from "@/lib/ai/local-llm-client";
import {
  ATLAS_INTENT_CLASSIFIER_SYSTEM,
  buildAtlasIntentClassifierPrompt,
  parseAtlasIntentFromLlm,
} from "@/lib/ai/prompts/atlas-intent";

export async function classifyAtlasIntentWithLlm(
  message: string,
  options?: { activeDocumentTask?: boolean },
): Promise<AtlasClassifiedIntent | null> {
  const config = await getAiRuntimeConfig();
  if (!config.enabled) return null;

  try {
    const result = await generateLocalCompletion({
      system: ATLAS_INTENT_CLASSIFIER_SYSTEM,
      prompt: buildAtlasIntentClassifierPrompt(message, options),
      temperature: 0,
      maxTokens: 220,
      timeoutMs: 12_000,
      responseFormat: "json",
    });
    const payload = parseAtlasIntentFromLlm(result.text);
    if (!payload?.intent) return null;
    return mapLlmPayloadToIntent(payload, message);
  } catch (err) {
    if (err instanceof LocalLlmError && (err.code === "disabled" || err.code === "timeout")) {
      return null;
    }
    return null;
  }
}
