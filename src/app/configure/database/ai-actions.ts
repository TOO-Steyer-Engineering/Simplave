"use server";

import { revalidatePath } from "next/cache";

import {
  checkDockerAvailability,
  type DockerAvailability,
} from "@/lib/runtime/docker.server";
import {
  buildOllamaManualInstructions,
  DEFAULT_OLLAMA_MODEL,
  detectPlatform,
  getOllamaInstallStatus,
  installOllamaAuto,
  isOllamaContainerRunning,
  isValidModelName,
  OLLAMA_CONTAINER_NAME,
  OLLAMA_MANAGED_CONFIG_URL,
  SUGGESTED_OLLAMA_MODELS,
  refreshOllamaSuggestedModels,
  filterSuggestedModelNames,
  warmUpOllamaModel,
  type OllamaInstallStatus,
  type OllamaManualInstructions,
  type PlatformInfo,
} from "@/lib/runtime/ollama-installer.server";
import {
  getAiRuntimeConfig,
  isInternalLlmHost,
  type AiRuntimeConfig,
} from "@/lib/ai/ai-config";
import {
  aiEndpointMode,
  normalizeAiEndpointInput,
  type AiEndpointMode,
  type AiEndpointRejection,
} from "@/lib/ai/ai-endpoint";
import { findMissingModels, parseOpenAiModelIds } from "@/lib/ai/ollama-model-list";
import { DEDICATED_NODE_KEEP_ALIVE } from "@/lib/ai/ollama-tuning";
import {
  getRuntimeAiConfig,
  saveAiRuntimeSettings,
} from "@/lib/database/runtime.server";

/** Kurze Budgets: beide Aufrufe blockieren die Setup-UI. */
const ENDPOINT_TEST_TIMEOUT_MS = 8_000;
const ENDPOINT_PROBE_TIMEOUT_MS = 4_000;

function revalidateAiSurfaces() {
  revalidatePath("/", "layout");
  revalidatePath("/configure/database");
  revalidatePath("/settings/data-hosting/ai");
}

/**
 * Fragt die Modell-Liste ueber HTTP ab. Funktioniert fuer den verwalteten
 * Container genauso wie fuer einen KI-Knoten im LAN, auf dem kein Docker-
 * Zugriff moeglich ist.
 */
async function fetchEndpointModelIds(
  config: Pick<AiRuntimeConfig, "baseUrl" | "apiKey">,
  timeoutMs: number,
): Promise<string[]> {
  const response = await fetch(`${config.baseUrl}/v1/models`, {
    method: "GET",
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
    ...(config.apiKey ? { headers: { authorization: `Bearer ${config.apiKey}` } } : {}),
  });
  if (!response.ok) {
    throw new Error(`Endpunkt antwortete mit HTTP ${response.status}.`);
  }
  return parseOpenAiModelIds(await response.json());
}

export type AiStatusResult = {
  availability: DockerAvailability;
  platform: PlatformInfo;
  containerRunning: boolean;
  /** Antwortet der konfigurierte Endpunkt? Bei `managed` identisch zum Container-Status. */
  endpointReachable: boolean;
  installStatus: OllamaInstallStatus;
  manualInstructions: OllamaManualInstructions;
  suggestedModels: string[];
  defaultModel: string;
  config: {
    enabled: boolean;
    /** Effektive HTTP-Adresse (aufgeloest). */
    baseUrl: string;
    /** Rohwert aus der Runtime-Config — Eingabewert des Endpunkt-Felds. */
    storedBaseUrl: string;
    endpointMode: AiEndpointMode;
    model: string;
  };
};

export async function getAiStatusAction(): Promise<AiStatusResult> {
  const [availability, platform, installStatus, containerRunning, effectiveConfig, stored] =
    await Promise.all([
      checkDockerAvailability(),
      detectPlatform(),
      getOllamaInstallStatus(),
      isOllamaContainerRunning(),
      getAiRuntimeConfig(),
      getRuntimeAiConfig(),
    ]);

  const storedBaseUrl = stored?.baseUrl?.trim() || OLLAMA_MANAGED_CONFIG_URL;
  const endpointMode = aiEndpointMode(storedBaseUrl);

  // Ein externer Knoten laesst sich nur ueber HTTP pruefen; der Docker-Status
  // sagt ueber ihn nichts aus.
  let endpointReachable = containerRunning;
  if (endpointMode === "custom") {
    endpointReachable = effectiveConfig.enabled
      ? await fetchEndpointModelIds(effectiveConfig, ENDPOINT_PROBE_TIMEOUT_MS).then(
          () => true,
          () => false,
        )
      : false;
  }

  return {
    availability,
    platform,
    containerRunning,
    endpointReachable,
    installStatus,
    manualInstructions: buildOllamaManualInstructions(platform, effectiveConfig.model),
    suggestedModels: filterSuggestedModelNames([...SUGGESTED_OLLAMA_MODELS]),
    defaultModel: DEFAULT_OLLAMA_MODEL,
    config: {
      enabled: effectiveConfig.enabled,
      baseUrl: effectiveConfig.baseUrl,
      storedBaseUrl,
      endpointMode,
      model: effectiveConfig.model,
    },
  };
}

export async function pollAiInstallStatusAction(): Promise<{
  status: OllamaInstallStatus;
  containerRunning: boolean;
}> {
  const [status, containerRunning] = await Promise.all([
    getOllamaInstallStatus(),
    isOllamaContainerRunning(),
  ]);
  return { status, containerRunning };
}

export type LaunchOllamaResult =
  | {
      status: "success";
      message: string;
      model: string;
      baseUrl: string;
      verified: boolean;
      /** True, wenn ein konfigurierter KI-Knoten bewusst aktiv geblieben ist. */
      endpointKept: boolean;
    }
  | { status: "error"; message: string };

export async function launchOllamaAction(modelInput?: string): Promise<LaunchOllamaResult> {
  const model = (modelInput ?? "").trim() || DEFAULT_OLLAMA_MODEL;
  if (!isValidModelName(model)) {
    return { status: "error", message: `Ungültiger Modellname: ${model}` };
  }

  const before = await getRuntimeAiConfig();
  // Ein eingetragener KI-Knoten darf durch eine lokale Installation nicht
  // stillschweigend ueberschrieben werden.
  const endpointKept = aiEndpointMode(before?.baseUrl) === "custom";

  const result = await installOllamaAuto({ model });

  if (result.status === "error") {
    return { status: "error", message: result.error };
  }

  await saveAiRuntimeSettings({
    enabled: true,
    baseUrl: endpointKept ? undefined : OLLAMA_MANAGED_CONFIG_URL,
    model: result.model,
  });

  revalidateAiSurfaces();

  return {
    status: "success",
    message: result.verified
      ? "KI-Assistent wurde installiert und aktiviert."
      : "Installation abgeschlossen, Modell konnte aber nicht verifiziert werden. Bitte Log prüfen.",
    model: result.model,
    baseUrl: endpointKept ? (before?.baseUrl ?? result.baseUrl) : result.baseUrl,
    verified: result.verified,
    endpointKept,
  };
}

export type SaveAiEndpointResult =
  | { status: "success"; mode: AiEndpointMode; baseUrl: string }
  | { status: "error"; message: string };

const ENDPOINT_REJECTION_MESSAGES: Record<AiEndpointRejection, string> = {
  invalid_url:
    "Ungültige Adresse. Bitte die vollständige URL angeben, z. B. http://192.168.1.50:11434.",
  unsupported_protocol: "Nur http:// und https:// werden unterstützt.",
  external_host:
    "Nur Adressen im lokalen Netz sind erlaubt (z. B. 192.168.x.x, 10.x.x.x oder ein Name auf .local).",
};

/**
 * Speichert den Ollama-Endpunkt: entweder der verwaltete Container oder ein
 * separater KI-Knoten im LAN (docs/ops/KI_KNOTEN_EINRICHTEN.md).
 */
export async function saveAiEndpointAction(input: string): Promise<SaveAiEndpointResult> {
  const endpoint = normalizeAiEndpointInput(input);
  if (!endpoint.ok) {
    return { status: "error", message: ENDPOINT_REJECTION_MESSAGES[endpoint.reason] };
  }

  const stored = await getRuntimeAiConfig();
  await saveAiRuntimeSettings({
    enabled: stored?.enabled ?? false,
    baseUrl: endpoint.value,
  });
  revalidateAiSurfaces();

  // Ein externer Knoten wird vom Installer nie vorgeladen. Ohne diesen Anstoss
  // liefe die erste Nutzerfrage in einen Kaltstart.
  if (endpoint.mode === "custom" && stored?.model) {
    void warmUpOllamaModel(stored.model, {
      baseUrl: endpoint.value,
      keepAlive: DEDICATED_NODE_KEEP_ALIVE,
    });
  }

  return { status: "success", mode: endpoint.mode, baseUrl: endpoint.value };
}

export type SkipAiResult = { status: "success" };

/**
 * Expliziter Skip: schreibt ai.enabled=false, damit der KI-Assistent
 * deaktiviert bleibt (auch wenn ein ERP_AI_ENABLED-Env gesetzt wäre).
 */
export async function skipAiSetupAction(): Promise<SkipAiResult> {
  await saveAiRuntimeSettings({ enabled: false });
  revalidateAiSurfaces();
  return { status: "success" };
}

export type SetAiEnabledResult =
  | { status: "success"; enabled: boolean }
  | { status: "error"; message: string };

/**
 * Schaltet den KI-Assistenten nachträglich an/aus, ohne neu zu installieren.
 * Beim Aktivieren muss ein Modell konfiguriert sein.
 */
export async function setAiEnabledAction(enabled: boolean): Promise<SetAiEnabledResult> {
  const stored = await getRuntimeAiConfig();
  if (enabled && !(stored?.model?.trim())) {
    return {
      status: "error",
      message: "Es ist kein Modell konfiguriert. Bitte installiere zuerst das LLM.",
    };
  }
  await saveAiRuntimeSettings({ enabled });
  revalidateAiSurfaces();
  return { status: "success", enabled };
}

export type TestAiConnectionResult =
  | { status: "ok"; message: string; models: string }
  | { status: "warning"; message: string; models: string }
  | { status: "error"; message: string };

export type RefreshOllamaModelsResult =
  | { status: "success"; models: string[]; fromLibrary: boolean }
  | { status: "error"; message: string };

/** Laedt Modellvorschlaege aus Ollama-Bibliothek und lokalem Container neu. */
export async function refreshOllamaModelsAction(): Promise<RefreshOllamaModelsResult> {
  try {
    const { models, libraryAvailable, localCount } = await refreshOllamaSuggestedModels();
    if (models.length === 0) {
      return {
        status: "error",
        message: "No models returned.",
      };
    }
    return {
      status: "success",
      models,
      fromLibrary: libraryAvailable || localCount > 0,
    };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Verbindungstest gegen die effektive HTTP-Basis-URL (identisch zum Chat-Pfad).
 * Der Docker-Status wird nur geprueft, wenn der verwaltete Container das Ziel
 * ist — ein KI-Knoten im LAN wird ausschliesslich ueber HTTP getestet.
 */
export async function testAiConnectionAction(): Promise<TestAiConnectionResult> {
  const config = await getAiRuntimeConfig();
  if (!config.enabled) {
    return {
      status: "error",
      message: "KI-Assistent ist deaktiviert.",
    };
  }
  if (!isInternalLlmHost(config.baseUrl)) {
    return {
      status: "error",
      message: `Basis-URL „${config.baseUrl}" ist kein interner Host.`,
    };
  }

  const stored = await getRuntimeAiConfig();
  if (aiEndpointMode(stored?.baseUrl) === "managed" && !(await isOllamaContainerRunning())) {
    return {
      status: "error",
      message: `Container „${OLLAMA_CONTAINER_NAME}" läuft nicht. Bitte installiere/starte das LLM.`,
    };
  }

  let available: string[];
  try {
    available = await fetchEndpointModelIds(config, ENDPOINT_TEST_TIMEOUT_MS);
  } catch (error) {
    return {
      status: "error",
      message: `${config.baseUrl} ist nicht erreichbar: ${
        error instanceof Error ? error.message : String(error)
      }`,
    };
  }

  const models = available.join("\n");
  const missing = findMissingModels(available, [config.model, config.visionModel]);

  if (missing.includes(config.model)) {
    return {
      status: "error",
      message: `Verbindung steht, aber das Modell „${config.model}" ist auf ${config.baseUrl} nicht vorhanden.`,
    };
  }
  if (missing.length > 0) {
    return {
      status: "warning",
      message: `Verbindung steht. Das Doc-VLM „${config.visionModel}" fehlt auf ${config.baseUrl} — Atlas-Chat läuft, aber schwierige Belegfotos nutzen keinen VLM-Fallback (ocr pull: ollama pull ${config.visionModel}).`,
      models,
    };
  }

  return {
    status: "ok",
    message: "Verbindung zum lokalen LLM erfolgreich.",
    models,
  };
}
