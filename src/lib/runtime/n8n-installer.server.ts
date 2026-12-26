import path from "node:path";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";

import {
  buildN8nDockerRunCommand,
  DEFAULT_DOCKER_OPTIONS,
  DEFAULT_N8N_OPTIONS,
  EASYERP_DOCKER_NETWORK,
  type DockerN8nInfo,
} from "@/lib/runtime/docker.server";
import { detectPlatform, type PlatformInfo } from "@/lib/runtime/docker-installer.server";
import {
  startN8n,
  type N8nInstallPhase,
  type N8nProgressReporter,
} from "@/lib/automations/n8n.server";

const N8N_PROXY_PREFIX = "/api/automations";

export const N8N_MANUAL_PLACEHOLDERS = {
  dbPassword: "<N8N_DB_PASSWORD>",
  encryptionKey: "<N8N_ENCRYPTION_KEY>",
  apiToken: "<EASYERP_API_TOKEN>",
} as const;

export type N8nManualInstructions = {
  steps: { titleKey: string; command: string }[];
  docsUrl: string;
};

function toContainerReachableUrl(appUrl: string): string {
  try {
    const url = new URL(appUrl);
    if (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "::1") {
      url.hostname = "host.docker.internal";
    }
    return url.toString().replace(/\/+$/u, "");
  } catch {
    return appUrl.replace(/\/+$/u, "");
  }
}

export type BuildN8nManualInstructionsInput = {
  containerName: string;
  imageTag: string;
  port: number;
  databaseHost: string;
  databaseName: string;
  encryptionKey?: string | null;
  dbRolePassword?: string | null;
  apiToken?: string | null;
  appUrl: string;
  defaultLocale?: string | null;
};

export function buildN8nDockerInfoForManual(input: BuildN8nManualInstructionsInput): DockerN8nInfo {
  const publicBaseUrl = `${input.appUrl.replace(/\/+$/u, "")}${N8N_PROXY_PREFIX}`;
  return {
    containerName: input.containerName,
    imageTag: input.imageTag,
    port: input.port,
    databaseHost: input.databaseHost,
    databasePort: 5432,
    databaseName: input.databaseName,
    databaseUser: DEFAULT_N8N_OPTIONS.databaseUser,
    databasePassword: input.dbRolePassword?.trim() || N8N_MANUAL_PLACEHOLDERS.dbPassword,
    databaseSchema: DEFAULT_N8N_OPTIONS.databaseSchema,
    encryptionKey: input.encryptionKey?.trim() || N8N_MANUAL_PLACEHOLDERS.encryptionKey,
    publicBaseUrl,
    customNodesHostPath: path.join(process.cwd(), "automations", "nodes"),
    apiBaseUrl: toContainerReachableUrl(input.appUrl),
    apiToken: input.apiToken?.trim() || N8N_MANUAL_PLACEHOLDERS.apiToken,
    defaultLocale: input.defaultLocale?.trim() || "en",
  };
}

/**
 * Manuelle Anleitung als Fallback bzw. Transparenz – analog zum KI-Assistenten.
 * Plattformspezifische Docker-Hinweise plus Netzwerk- und Container-Befehle.
 */
export function buildN8nManualInstructions(
  platform: PlatformInfo,
  input: BuildN8nManualInstructionsInput,
): N8nManualInstructions {
  const dockerInfo = buildN8nDockerInfoForManual(input);
  const networkStep = {
    titleKey: "ensureNetwork",
    command: `docker network create ${EASYERP_DOCKER_NETWORK}`,
  };
  const startStep = {
    titleKey: "startContainer",
    command: buildN8nDockerRunCommand(dockerInfo),
  };
  const resumeStep = {
    titleKey: "resumeContainer",
    command: `docker start ${input.containerName}`,
  };

  if (platform.os === "darwin") {
    return {
      docsUrl: "https://docs.n8n.io/hosting/installation/docker/",
      steps: [
        { titleKey: "dockerDesktopMac", command: "open -a Docker" },
        networkStep,
        startStep,
        resumeStep,
      ],
    };
  }

  if (platform.os === "win32") {
    return {
      docsUrl: "https://docs.n8n.io/hosting/installation/docker/",
      steps: [
        { titleKey: "dockerDesktopWindows", command: "Docker Desktop" },
        networkStep,
        startStep,
        resumeStep,
      ],
    };
  }

  return {
    docsUrl: "https://docs.n8n.io/hosting/installation/docker/",
    steps: [
      { titleKey: "dockerEngineLinux", command: "sudo systemctl enable --now docker" },
      networkStep,
      startStep,
      resumeStep,
    ],
  };
}

export { detectPlatform };
export type { N8nInstallPhase };

const INSTALL_STATUS_PATH = path.join(process.cwd(), "data", "n8n-install-status.json");

export type N8nInstallStatus = {
  phase: N8nInstallPhase;
  message: string;
  log: string[];
  startedAt: string | null;
  updatedAt: string;
  finishedAt: string | null;
  error: string | null;
};

let currentStatus: N8nInstallStatus | null = null;
let writeChain: Promise<void> = Promise.resolve();

function nowIso() {
  return new Date().toISOString();
}

function defaultStatus(): N8nInstallStatus {
  return {
    phase: "idle",
    message: "Bereit.",
    log: [],
    startedAt: null,
    updatedAt: nowIso(),
    finishedAt: null,
    error: null,
  };
}

function appendLogLine(log: string[], line: string): string[] {
  const trimmed = line.trim();
  if (!trimmed) return log;
  const next = [...log, trimmed];
  return next.length > 400 ? next.slice(next.length - 400) : next;
}

async function readInstallStatusFromDisk(): Promise<N8nInstallStatus | null> {
  if (!existsSync(INSTALL_STATUS_PATH)) return null;
  try {
    const raw = await readFile(INSTALL_STATUS_PATH, "utf8");
    return JSON.parse(raw) as N8nInstallStatus;
  } catch {
    return null;
  }
}

function persistInstallStatus(status: N8nInstallStatus) {
  writeChain = writeChain
    .then(async () => {
      await mkdir(path.dirname(INSTALL_STATUS_PATH), { recursive: true });
      await writeFile(INSTALL_STATUS_PATH, JSON.stringify(status, null, 2), "utf8");
    })
    .catch(() => undefined);
}

function writeInstallStatus(status: N8nInstallStatus) {
  currentStatus = status;
  persistInstallStatus(status);
}

function updateInstallStatus(
  patch: Partial<N8nInstallStatus> & { logLine?: string },
): N8nInstallStatus {
  const base = currentStatus ?? defaultStatus();
  const log =
    patch.logLine !== undefined
      ? appendLogLine(base.log, patch.logLine)
      : (patch.log ?? base.log);

  const next: N8nInstallStatus = {
    phase: patch.phase ?? base.phase,
    message: patch.message ?? base.message,
    log,
    startedAt: patch.startedAt ?? base.startedAt,
    updatedAt: nowIso(),
    finishedAt: patch.finishedAt ?? base.finishedAt,
    error: patch.error ?? base.error,
  };

  writeInstallStatus(next);
  return next;
}

export async function getN8nInstallStatus(): Promise<N8nInstallStatus> {
  const fromDisk = await readInstallStatusFromDisk();
  if (!currentStatus) {
    if (fromDisk) {
      currentStatus = fromDisk;
      return fromDisk;
    }
    return defaultStatus();
  }
  if (fromDisk && fromDisk.updatedAt > currentStatus.updatedAt) {
    currentStatus = fromDisk;
  }
  return currentStatus;
}

export type InstallN8nResult =
  | { status: "success"; log: string[]; verified: boolean }
  | { status: "error"; log: string[]; error: string };

export async function installN8nAuto(appUrl: string): Promise<InstallN8nResult> {
  const startedAt = nowIso();
  writeInstallStatus({
    phase: "checking_platform",
    message: "Docker wird geprüft …",
    log: ["Starte n8n-Installation …"],
    startedAt,
    updatedAt: startedAt,
    finishedAt: null,
    error: null,
  });

  const reporter: N8nProgressReporter = {
    phase: (phase, message) => {
      updateInstallStatus({ phase, message, logLine: message });
    },
    log: (line) => {
      updateInstallStatus({ logLine: line });
    },
  };

  try {
    const result = await startN8n(appUrl, reporter);
    if (result.status === "error") {
      updateInstallStatus({
        phase: "error",
        message: result.message,
        error: result.message,
        finishedAt: nowIso(),
        logLine: result.message,
      });
      return { status: "error", log: (await getN8nInstallStatus()).log, error: result.message };
    }

    updateInstallStatus({
      phase: "completed",
      message: result.message,
      finishedAt: nowIso(),
      logLine: result.message,
    });
    return {
      status: "success",
      log: (await getN8nInstallStatus()).log,
      verified: result.verified === true,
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
    return { status: "error", log: (await getN8nInstallStatus()).log, error: message };
  }
}
