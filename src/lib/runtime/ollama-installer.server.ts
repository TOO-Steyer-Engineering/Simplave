import { exec, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

import {
  buildWarmUpRequest,
  ollamaTuningEnvArgs,
  recommendOllamaKeepAlive,
} from "@/lib/ai/ollama-tuning";
import {
  checkDockerAvailability,
  ensureEasyErpDockerNetwork,
  EASYERP_DOCKER_NETWORK,
  getStackBindHost,
  isContainerRunning,
  loopbackPortPublishDockerArgs,
} from "@/lib/runtime/docker.server";
import { detectPlatform, type PlatformInfo } from "@/lib/runtime/docker-installer.server";
import {
  isAppRunningInDocker,
  OLLAMA_CONTAINER_NAME,
  OLLAMA_INTERNAL_PORT,
  OLLAMA_MANAGED_CONFIG_URL,
  ollamaLoopbackBaseUrl,
} from "@/lib/ai/resolve-ollama-base-url";

const execAsync = promisify(exec);

/**
 * Lokales LLM (Ollama) als Docker-Container im bestehenden easyerp-net.
 * Der Dienst ist zusaetzlich am Loopback des Hosts erreichbar (127.0.0.1:11434),
 * damit die App unabhaengig vom Betriebsmodus (Host oder Container) HTTP sprechen kann.
 * Inter-Container-Traffic nutzt weiterhin den internen DNS-Namen `ai`.
 */
export {
  OLLAMA_CONTAINER_NAME,
  OLLAMA_INTERNAL_BASE_URL,
  OLLAMA_INTERNAL_PORT,
  OLLAMA_MANAGED_CONFIG_URL,
} from "@/lib/ai/resolve-ollama-base-url";
export const OLLAMA_IMAGE = "ollama/ollama";
export const OLLAMA_VOLUME = "ollama";
export const DEFAULT_OLLAMA_MODEL = "qwen2.5:3b";

/** Empfohlene Modelle fuer die Auswahl in der Setup-UI (Instruct, Q4). */
export const SUGGESTED_OLLAMA_MODELS = ["qwen2.5:7b", "qwen2.5:3b", "mistral"] as const;

export type OllamaInstallPhase =
  | "idle"
  | "checking_platform"
  | "starting_container"
  | "waiting_ready"
  | "pulling_model"
  | "verifying"
  | "completed"
  | "error";

export type OllamaInstallStatus = {
  phase: OllamaInstallPhase;
  message: string;
  log: string[];
  model: string | null;
  startedAt: string | null;
  updatedAt: string;
  finishedAt: string | null;
  error: string | null;
};

const INSTALL_STATUS_PATH = path.join(process.cwd(), "data", "ollama-install-status.json");

// Ollama-Modellnamen: Buchstaben, Ziffern, Punkt, Bindestrich, Unterstrich,
// Doppelpunkt (Tag) und Slash (Namespace). Schuetzt vor Shell-Injection, da
// der Wert an `docker exec ... ollama pull <model>` weitergegeben wird.
const MODEL_NAME_PATTERN = /^[A-Za-z0-9._:/-]{1,128}$/;

export function isValidModelName(model: string): boolean {
  return MODEL_NAME_PATTERN.test(model);
}

function nowIso() {
  return new Date().toISOString();
}

// In-Memory-Status ist die "Source of Truth" innerhalb des Node-Prozesses.
// Der Modell-Pull erzeugt viele Status-Updates pro Sekunde; ein Read-Modify-
// Write gegen die JSON-Datei pro Update fuehrt zu Races (halb geschriebene
// Datei -> Parse-Fehler -> Fallback auf "idle"). Deshalb halten wir den Status
// im Speicher und persistieren ihn ueber eine serialisierte Schreibkette.
let currentStatus: OllamaInstallStatus | null = null;
let writeChain: Promise<void> = Promise.resolve();

function defaultStatus(): OllamaInstallStatus {
  return {
    phase: "idle",
    message: "Bereit.",
    log: [],
    model: null,
    startedAt: null,
    updatedAt: nowIso(),
    finishedAt: null,
    error: null,
  };
}

// Entfernt ANSI-/Terminal-Steuersequenzen (Ollama nutzt Fortschrittsbalken).
// Auch Reste wie "[K", "[?25h" oder "[?2026l" werden entfernt – diese tauchen
// auf, wenn der ESC-Char an einer Chunk-Grenze abgeschnitten wurde.
function stripAnsi(value: string): string {
  return value
    // eslint-disable-next-line no-control-regex
    .replace(/\u001b/g, "")
    .replace(/\[[0-9;?]*[A-Za-z]/g, "")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .trimEnd();
}

// Fortschrittszeilen ("pulling <hash>: 45% ...") werden in-place ersetzt statt
// angehaengt, damit der Log nicht mit tausenden Duplikaten zulaeuft.
function progressKey(line: string): string | null {
  const match = /^(pulling|verifying|writing)\s+[0-9a-f]+/i.exec(line);
  return match ? match[0].toLowerCase() : null;
}

function appendLogLine(log: string[], rawLine: string): string[] {
  const line = stripAnsi(rawLine).trim();
  if (!line) return log;
  const key = progressKey(line);
  if (key && log.length > 0 && progressKey(log[log.length - 1]) === key) {
    const copy = log.slice();
    copy[copy.length - 1] = line;
    return copy;
  }
  const next = [...log, line];
  return next.length > 400 ? next.slice(next.length - 400) : next;
}

async function readInstallStatusFromDisk(): Promise<OllamaInstallStatus | null> {
  if (!existsSync(INSTALL_STATUS_PATH)) return null;
  try {
    const raw = await readFile(INSTALL_STATUS_PATH, "utf8");
    return JSON.parse(raw) as OllamaInstallStatus;
  } catch {
    return null;
  }
}

function persistInstallStatus(status: OllamaInstallStatus) {
  writeChain = writeChain
    .then(async () => {
      await mkdir(path.dirname(INSTALL_STATUS_PATH), { recursive: true });
      await writeFile(INSTALL_STATUS_PATH, JSON.stringify(status, null, 2), "utf8");
    })
    .catch(() => {
      // Persistenzfehler sind unkritisch – der In-Memory-Status bleibt korrekt.
    });
}

function writeInstallStatus(status: OllamaInstallStatus) {
  currentStatus = status;
  persistInstallStatus(status);
}

export async function getOllamaInstallStatus(): Promise<OllamaInstallStatus> {
  const fromDisk = await readInstallStatusFromDisk();
  if (!currentStatus) {
    if (fromDisk) {
      currentStatus = fromDisk;
      return fromDisk;
    }
    return defaultStatus();
  }
  // Installation laeuft oft in einem anderen Worker; Poll-Requests muessen
  // neuere Eintraege von der JSON-Datei uebernehmen statt den ersten Snapshot.
  if (fromDisk && fromDisk.updatedAt > currentStatus.updatedAt) {
    currentStatus = fromDisk;
  }
  return currentStatus;
}

// Synchroner Kern (keine awaits vor der Mutation) -> auch bei vielen parallelen
// Aufrufen aus dem Stream-Handler entstehen keine Races.
function updateInstallStatus(
  patch: Partial<OllamaInstallStatus> & { logLine?: string },
): OllamaInstallStatus {
  const base = currentStatus ?? defaultStatus();
  const log =
    patch.logLine !== undefined
      ? appendLogLine(base.log, patch.logLine)
      : (patch.log ?? base.log);

  const next: OllamaInstallStatus = {
    phase: patch.phase ?? base.phase,
    message: patch.message ?? base.message,
    log,
    model: patch.model !== undefined ? patch.model : base.model,
    startedAt: patch.startedAt ?? base.startedAt,
    updatedAt: nowIso(),
    finishedAt: patch.finishedAt ?? base.finishedAt,
    error: patch.error ?? base.error,
  };

  writeInstallStatus(next);
  return next;
}

function streamCommand(
  command: string,
  args: string[],
  onLine: (line: string) => void,
): Promise<{ exitCode: number; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderrBuf = "";

    const handle = (chunk: Buffer | string) => {
      const text = chunk.toString();
      // Ollama nutzt Carriage-Return fuer Fortschrittsbalken; auch \r splitten.
      for (const line of text.split(/\r?\n|\r/)) {
        const trimmed = line.replace(/\s+$/g, "");
        if (trimmed.length > 0) onLine(trimmed);
      }
    };

    child.stdout?.on("data", handle);
    child.stderr?.on("data", (chunk) => {
      stderrBuf += chunk.toString();
      handle(chunk);
    });

    child.on("error", reject);
    child.on("close", (code) => {
      resolve({ exitCode: code ?? -1, stderr: stderrBuf });
    });
  });
}

/**
 * Wartet, bis der Ollama-Dienst im Container Anfragen beantwortet.
 * `ollama list` gibt 0 zurueck, sobald der Server lauscht.
 */
async function waitForOllamaReady(maxAttempts = 30): Promise<boolean> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      await execAsync(`docker exec ${OLLAMA_CONTAINER_NAME} ollama list`, { timeout: 5000 });
      return true;
    } catch {
      // Server noch nicht bereit – weiter warten.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
}

export type InstallOllamaResult =
  | { status: "success"; log: string[]; verified: boolean; baseUrl: string; model: string }
  | { status: "error"; log: string[]; error: string };

/**
 * Startet Ollama als Docker-Container im easyerp-net und laedt das gewuenschte
 * Modell mit Live-Fortschritt. Idempotent: ein bestehender `ai`-Container wird
 * vorher entfernt und neu erstellt; das Modell-Volume `ollama` bleibt erhalten.
 */
export async function installOllamaAuto(options: { model: string }): Promise<InstallOllamaResult> {
  const model = options.model.trim() || DEFAULT_OLLAMA_MODEL;
  const startedAt = nowIso();

  if (!isValidModelName(model)) {
    const error = `Ungueltiger Modellname: ${model}`;
    writeInstallStatus({
      phase: "error",
      message: error,
      log: [error],
      model,
      startedAt,
      updatedAt: startedAt,
      finishedAt: startedAt,
      error,
    });
    return { status: "error", log: [error], error };
  }

  writeInstallStatus({
    phase: "checking_platform",
    message: "Docker wird geprüft …",
    log: ["Prüfe Docker-Verfügbarkeit …"],
    model,
    startedAt,
    updatedAt: startedAt,
    finishedAt: null,
    error: null,
  });

  const availability = await checkDockerAvailability();
  if (!availability.available) {
    const error =
      availability.reason ??
      "Docker ist nicht verfügbar. Bitte richte zuerst die Datenbank (Docker) ein.";
    updateInstallStatus({ phase: "error", message: error, error, finishedAt: nowIso() });
    return { status: "error", log: (await getOllamaInstallStatus()).log, error };
  }

  try {
    updateInstallStatus({
      phase: "starting_container",
      message: "Ollama-Container wird gestartet …",
      logLine: `Docker-Netz ${EASYERP_DOCKER_NETWORK} wird sichergestellt …`,
    });

    await ensureEasyErpDockerNetwork();

    // Idempotent: vorhandenen Container entfernen (Volume bleibt erhalten).
    await execAsync(`docker rm -f ${OLLAMA_CONTAINER_NAME}`, { timeout: 20000 }).catch(() => {
      // "no such container" ist ok.
    });

    updateInstallStatus({
      logLine: `docker run -d --name ${OLLAMA_CONTAINER_NAME} (Loopback ${getStackBindHost()}:${OLLAMA_INTERNAL_PORT}) …`,
    });

    const runArgs = buildOllamaContainerRunArgs();
    const runResult = await streamCommand("docker", runArgs, (line) => {
      updateInstallStatus({ logLine: line });
    });
    if (runResult.exitCode !== 0) {
      throw new Error(
        `Ollama-Container konnte nicht gestartet werden (Exit ${runResult.exitCode}). ${runResult.stderr.slice(0, 500)}`,
      );
    }

    updateInstallStatus({
      phase: "waiting_ready",
      message: "Warte, bis der Ollama-Dienst bereit ist …",
      logLine: "Warte auf Ollama-Server …",
    });

    const ready = await waitForOllamaReady();
    if (!ready) {
      throw new Error("Ollama-Dienst wurde nicht rechtzeitig bereit.");
    }

    updateInstallStatus({
      phase: "pulling_model",
      message: `Modell „${model}" wird geladen (das kann je nach Größe einige Minuten dauern) …`,
      logLine: `docker exec ${OLLAMA_CONTAINER_NAME} ollama pull ${model}`,
    });

    const pullResult = await streamCommand(
      "docker",
      ["exec", OLLAMA_CONTAINER_NAME, "ollama", "pull", model],
      (line) => {
        updateInstallStatus({ logLine: line });
      },
    );
    if (pullResult.exitCode !== 0) {
      throw new Error(
        `Modell-Download fehlgeschlagen (Exit ${pullResult.exitCode}). ${pullResult.stderr.slice(0, 500)}`,
      );
    }

    updateInstallStatus({
      phase: "verifying",
      message: "Installation wird verifiziert …",
      logLine: `docker exec ${OLLAMA_CONTAINER_NAME} ollama list`,
    });

    let verified = false;
    try {
      const { stdout } = await execAsync(
        `docker exec ${OLLAMA_CONTAINER_NAME} ollama list`,
        { timeout: 8000 },
      );
      updateInstallStatus({ logLine: stdout.trim() });
      // Modellname kann mit/ohne :tag gelistet sein.
      const base = model.split(":")[0];
      verified = stdout.includes(base);
    } catch (error) {
      updateInstallStatus({
        logLine: `Verifikation fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`,
      });
    }

    const finishedAt = nowIso();
    updateInstallStatus({
      phase: "completed",
      message: verified
        ? `KI-Assistent ist bereit. Modell „${model}" wurde geladen.`
        : `Installation abgeschlossen, aber das Modell „${model}" konnte nicht verifiziert werden. Bitte prüfe den Log.`,
      finishedAt,
    });

    await warmUpOllamaModel(model);

    const final = await getOllamaInstallStatus();
    return {
      status: "success",
      log: final.log,
      verified,
      baseUrl: OLLAMA_MANAGED_CONFIG_URL,
      model,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    updateInstallStatus({
      phase: "error",
      message,
      error: message,
      finishedAt: nowIso(),
      logLine: message,
    });
    const final = await getOllamaInstallStatus();
    return { status: "error", log: final.log, error: message };
  }
}

export async function isOllamaContainerRunning(): Promise<boolean> {
  return isContainerRunning(OLLAMA_CONTAINER_NAME).catch(() => false);
}

export function buildOllamaContainerRunArgs(
  keepAlive: string = recommendOllamaKeepAlive(os.totalmem()),
): string[] {
  return [
    "run",
    "-d",
    "--name",
    OLLAMA_CONTAINER_NAME,
    ...loopbackPortPublishDockerArgs(OLLAMA_INTERNAL_PORT, OLLAMA_INTERNAL_PORT),
    "--network",
    EASYERP_DOCKER_NETWORK,
    "--restart",
    "unless-stopped",
    ...ollamaTuningEnvArgs(keepAlive),
    "-v",
    `${OLLAMA_VOLUME}:/root/.ollama`,
    OLLAMA_IMAGE,
  ];
}

async function isOllamaLoopbackPortPublished(): Promise<boolean> {
  if (isAppRunningInDocker()) return true;
  try {
    const { stdout } = await execAsync(
      `docker inspect ${OLLAMA_CONTAINER_NAME} --format '{{json .HostConfig.PortBindings}}'`,
      { timeout: 5000 },
    );
    const bindings = JSON.parse(stdout.trim()) as Record<
      string,
      { HostIp?: string; HostPort?: string }[] | null
    >;
    const binding = bindings?.[`${OLLAMA_INTERNAL_PORT}/tcp`];
    if (!Array.isArray(binding) || binding.length === 0) return false;
    const hostPort = binding[0]?.HostPort ?? "";
    const hostIp = binding[0]?.HostIp ?? "";
    const bindHost = getStackBindHost();
    return (
      hostPort === String(OLLAMA_INTERNAL_PORT) &&
      (hostIp === bindHost || hostIp === "127.0.0.1" || hostIp === "")
    );
  } catch {
    return false;
  }
}

/**
 * Stellt sicher, dass bestehende Ollama-Container auch vom Host-Prozess per HTTP
 * erreichbar sind (Loopback-Port). Idempotent; Modelle bleiben im Volume erhalten.
 */
export async function ensureOllamaLoopbackPort(): Promise<void> {
  if (isAppRunningInDocker()) return;
  if (!(await isOllamaContainerRunning())) return;
  if (await isOllamaLoopbackPortPublished()) return;

  await ensureEasyErpDockerNetwork();
  await execAsync(`docker rm -f ${OLLAMA_CONTAINER_NAME}`, { timeout: 20000 }).catch(() => {
    // Container evtl. bereits entfernt.
  });

  const runResult = await streamCommand("docker", buildOllamaContainerRunArgs(), () => {
    // Stille Reparatur – kein UI-Log noetig.
  });
  if (runResult.exitCode !== 0) {
    throw new Error(
      `Ollama-Container konnte nicht mit Loopback-Port neu gestartet werden (Exit ${runResult.exitCode}). ${runResult.stderr.slice(0, 500)}`,
    );
  }

  await waitForOllamaReady();
}

/**
 * Lädt das Modell einmal in den RAM (Preload), damit die erste echte
 * Nutzeranfrage nicht kalt startet. Fehler sind unkritisch (best effort).
 *
 * Ohne `baseUrl` gilt der lokale Container. Ein separater KI-Knoten muss
 * explizit übergeben werden — er ist über den Loopback nicht erreichbar.
 */
export async function warmUpOllamaModel(
  model: string,
  options: { baseUrl?: string; keepAlive?: string } = {},
): Promise<void> {
  const { url, body } = buildWarmUpRequest(
    options.baseUrl ?? ollamaLoopbackBaseUrl(),
    model,
    options.keepAlive ?? recommendOllamaKeepAlive(os.totalmem()),
  );
  try {
    await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    // Preload fehlgeschlagen — kein Abbruch der Installation.
  }
}

/** Max. Modellgroesse fuer Vorschlaege (Parameter in Milliarden). */
export const MAX_SUGGESTED_MODEL_PARAMS_B = 14;

/** Erkennt explizite Groessenangaben im Modellnamen (z. B. qwen2.5-coder:14b). */
export function parseModelParameterSizeB(name: string): number | null {
  const tagMatch = /:(\d+(?:\.\d+)?)b\b/i.exec(name);
  if (tagMatch) return Number.parseFloat(tagMatch[1]);

  const inlineMatch = /(?:^|[/_-])(\d+(?:\.\d+)?)b(?:$|[/_:-])/i.exec(name);
  if (inlineMatch) return Number.parseFloat(inlineMatch[1]);

  return null;
}

export function isModelWithinSuggestedSizeLimit(
  name: string,
  maxParamsB = MAX_SUGGESTED_MODEL_PARAMS_B,
): boolean {
  const explicit = parseModelParameterSizeB(name);
  if (explicit !== null) return explicit <= maxParamsB;

  const lower = name.toLowerCase();
  if (/(?:^|[/_:-])(1[5-9]|[2-9]\d|\d{3,})(?:\.\d+)?b\b/.test(lower)) return false;
  if (/\b(32|70|72|110|120|123|397|480|671|675)\b/.test(lower)) return false;
  if (/large|ultra|super|-next|:480b|:120b|:27b|:30b|:31b/i.test(lower)) return false;
  return true;
}

function filterSuggestedModelNames(names: string[]): string[] {
  return names.filter((name) => isModelWithinSuggestedSizeLimit(name));
}

export { filterSuggestedModelNames };

const OLLAMA_LIBRARY_TAGS_URL = "https://ollama.com/api/tags";
const LIBRARY_MODEL_LIMIT = 36;

type OllamaLibraryTag = {
  name?: string;
  model?: string;
  modified_at?: string;
  size?: number;
};

/** Laedt installierte Modelle aus dem lokalen Ollama-Container (falls er laeuft). */
export async function listLocalOllamaModels(): Promise<string[]> {
  if (!(await isOllamaContainerRunning())) return [];
  try {
    const { stdout } = await execAsync(`docker exec ${OLLAMA_CONTAINER_NAME} ollama list`, {
      timeout: 8000,
    });
    return stdout
      .split("\n")
      .slice(1)
      .map((line) => line.trim().split(/\s+/)[0] ?? "")
      .filter((name) => name && isValidModelName(name) && isModelWithinSuggestedSizeLimit(name));
  } catch {
    return [];
  }
}

/** Holt aktuelle Modellnamen aus der oeffentlichen Ollama-Bibliothek (ollama.com). */
export async function fetchOllamaLibraryModels(): Promise<string[]> {
  const response = await fetch(OLLAMA_LIBRARY_TAGS_URL, {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Ollama-Bibliothek nicht erreichbar (HTTP ${response.status}).`);
  }

  const data = (await response.json()) as { models?: OllamaLibraryTag[] };
  const entries = (data.models ?? [])
    .map((entry) => ({
      name: (entry.name ?? entry.model ?? "").trim(),
      modifiedAt: entry.modified_at ?? "",
      size: entry.size ?? 0,
    }))
    .filter((entry) => entry.name && isValidModelName(entry.name))
    // Cloud-only/Vorschau-Eintraege ohne Download-Groesse ausblenden.
    .filter((entry) => entry.size > 0)
    .filter((entry) => isModelWithinSuggestedSizeLimit(entry.name))
    .sort((left, right) => right.modifiedAt.localeCompare(left.modifiedAt));

  return entries.slice(0, LIBRARY_MODEL_LIMIT).map((entry) => entry.name);
}

function mergeUniqueModelNames(...lists: string[][]): string[] {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const list of lists) {
    for (const raw of list) {
      const name = raw.trim();
      if (!name || !isValidModelName(name)) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(name);
    }
  }
  return merged;
}

/**
 * Aktualisiert die Modellvorschlaege: lokale Installation + Ollama-Bibliothek +
 * statische Defaults, dedupliziert.
 */
export async function refreshOllamaSuggestedModels(): Promise<{
  models: string[];
  libraryAvailable: boolean;
  localCount: number;
}> {
  let library: string[] = [];
  let libraryAvailable = false;
  try {
    library = await fetchOllamaLibraryModels();
    libraryAvailable = library.length > 0;
  } catch {
    // Offline/air-gapped: nur lokale + statische Vorschlaege.
  }

  const local = await listLocalOllamaModels();
  const models = filterSuggestedModelNames(
    mergeUniqueModelNames(local, library, [...SUGGESTED_OLLAMA_MODELS]),
  );
  return { models, libraryAvailable, localCount: local.length };
}

export type OllamaManualInstructions = {
  // titleKey verweist auf i18n (configureAi.manualSteps.<titleKey>), damit die
  // Schrittbeschreibungen lokalisiert dargestellt werden. Nur die Befehle sind
  // sprachneutral.
  steps: { titleKey: string; command: string }[];
  docsUrl: string;
};

/**
 * Manuelle Anleitung als Fallback, falls die automatische Docker-Installation
 * nicht möglich ist (z. B. Docker fehlt). Plattformspezifische Hinweise.
 */
export function buildOllamaManualInstructions(
  platform: PlatformInfo,
  model = DEFAULT_OLLAMA_MODEL,
): OllamaManualInstructions {
  const dockerSteps = [
    {
      titleKey: "startContainer",
      command: `docker run -d --name ${OLLAMA_CONTAINER_NAME} -p ${getStackBindHost()}:${OLLAMA_INTERNAL_PORT}:${OLLAMA_INTERNAL_PORT} --network ${EASYERP_DOCKER_NETWORK} --restart unless-stopped -v ${OLLAMA_VOLUME}:/root/.ollama ${OLLAMA_IMAGE}`,
    },
    {
      titleKey: "pullModel",
      command: `docker exec -it ${OLLAMA_CONTAINER_NAME} ollama pull ${model}`,
    },
  ];

  if (platform.os === "darwin") {
    return {
      docsUrl: "https://docs.docker.com/desktop/install/mac-install/",
      steps: [
        {
          titleKey: "dockerDesktopMac",
          command: "open -a Docker",
        },
        ...dockerSteps,
      ],
    };
  }

  if (platform.os === "win32") {
    return {
      docsUrl: "https://docs.docker.com/desktop/install/windows-install/",
      steps: [
        {
          titleKey: "dockerDesktopWindows",
          command: "Docker Desktop",
        },
        ...dockerSteps,
      ],
    };
  }

  // Linux (Standardfall fuer Server): Docker laeuft nativ als Engine/Daemon,
  // kein Docker Desktop. Erster Schritt stellt sicher, dass der Dienst laeuft.
  return {
    docsUrl: "https://docs.docker.com/engine/install/",
    steps: [
      {
        titleKey: "dockerEngineLinux",
        command: "sudo systemctl enable --now docker",
      },
      ...dockerSteps,
    ],
  };
}

export { detectPlatform };
export type { PlatformInfo };
