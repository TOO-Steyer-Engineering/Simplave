import path from "node:path";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";

import {
  buildNodeRedDockerRunCommand,
  DEFAULT_NODERED_OPTIONS,
  EASYERP_DOCKER_NETWORK,
  type DockerNodeRedInfo,
} from "@/lib/runtime/docker.server";
import { detectPlatform, type PlatformInfo } from "@/lib/runtime/docker-installer.server";
import {
  startNodeRed,
  type NodeRedInstallPhase,
  type NodeRedProgressReporter,
} from "@/lib/automations/nodered.server";

export const NODERED_MANUAL_PLACEHOLDERS = {
  credentialSecret: "<NODERED_CREDENTIAL_SECRET>",
  apiToken: "<EASYERP_API_TOKEN>",
} as const;

export type NodeRedManualInstructions = {
  steps: { titleKey: string; command: string }[];
  docsUrl: string;
};

export type BuildNodeRedManualInstructionsInput = {
  containerName: string;
  imageTag: string;
  port: number;
  credentialSecret?: string | null;
  apiToken?: string | null;
  appUrl: string;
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

export function buildNodeRedDockerInfoForManual(
  input: BuildNodeRedManualInstructionsInput,
): DockerNodeRedInfo {
  return {
    containerName: input.containerName,
    imageTag: input.imageTag,
    port: input.port,
    credentialSecret:
      input.credentialSecret?.trim() || NODERED_MANUAL_PLACEHOLDERS.credentialSecret,
    settingsHostPath: path.join(process.cwd(), "automations", "nodered", "settings.js"),
    customNodesHostPath: path.join(process.cwd(), "automations", "nodered-nodes"),
    apiBaseUrl: toContainerReachableUrl(input.appUrl),
    apiToken: input.apiToken?.trim() || NODERED_MANUAL_PLACEHOLDERS.apiToken,
  };
}

/** Manuelle Anleitung als Fallback bzw. Transparenz – analog zum KI-Assistenten. */
export function buildNodeRedManualInstructions(
  platform: PlatformInfo,
  input: BuildNodeRedManualInstructionsInput,
): NodeRedManualInstructions {
  const dockerInfo = buildNodeRedDockerInfoForManual(input);
  const networkStep = {
    titleKey: "ensureNetwork",
    command: `docker network create ${EASYERP_DOCKER_NETWORK}`,
  };
  const startStep = {
    titleKey: "startContainer",
    command: buildNodeRedDockerRunCommand(dockerInfo),
  };
  const resumeStep = {
    titleKey: "resumeContainer",
    command: `docker start ${input.containerName}`,
  };

  if (platform.os === "darwin") {
    return {
      docsUrl: "https://nodered.org/docs/getting-started/docker/",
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
      docsUrl: "https://nodered.org/docs/getting-started/docker/",
      steps: [
        { titleKey: "dockerDesktopWindows", command: "Docker Desktop" },
        networkStep,
        startStep,
        resumeStep,
      ],
    };
  }

  return {
    docsUrl: "https://nodered.org/docs/getting-started/docker/",
    steps: [
      { titleKey: "dockerEngineLinux", command: "sudo systemctl enable --now docker" },
      networkStep,
      startStep,
      resumeStep,
    ],
  };
}

export { detectPlatform };
export type { NodeRedInstallPhase };

const INSTALL_STATUS_PATH = path.join(process.cwd(), "data", "nodered-install-status.json");

export type NodeRedInstallStatus = {
  phase: NodeRedInstallPhase;
  message: string;
  log: string[];
  startedAt: string | null;
  updatedAt: string;
  finishedAt: string | null;
  error: string | null;
};

let currentStatus: NodeRedInstallStatus | null = null;
let writeChain: Promise<void> = Promise.resolve();

function nowIso() {
  return new Date().toISOString();
}

function defaultStatus(): NodeRedInstallStatus {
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

async function readInstallStatusFromDisk(): Promise<NodeRedInstallStatus | null> {
  if (!existsSync(INSTALL_STATUS_PATH)) return null;
  try {
    const raw = await readFile(INSTALL_STATUS_PATH, "utf8");
    return JSON.parse(raw) as NodeRedInstallStatus;
  } catch {
    return null;
  }
}

function persistInstallStatus(status: NodeRedInstallStatus) {
  writeChain = writeChain
    .then(async () => {
      await mkdir(path.dirname(INSTALL_STATUS_PATH), { recursive: true });
      await writeFile(INSTALL_STATUS_PATH, JSON.stringify(status, null, 2), "utf8");
    })
    .catch(() => undefined);
}

function writeInstallStatus(status: NodeRedInstallStatus) {
  currentStatus = status;
  persistInstallStatus(status);
}

function updateInstallStatus(
  patch: Partial<NodeRedInstallStatus> & { logLine?: string },
): NodeRedInstallStatus {
  const base = currentStatus ?? defaultStatus();
  const log =
    patch.logLine !== undefined
      ? appendLogLine(base.log, patch.logLine)
      : (patch.log ?? base.log);

  const next: NodeRedInstallStatus = {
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

export async function getNodeRedInstallStatus(): Promise<NodeRedInstallStatus> {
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

export type InstallNodeRedResult =
  | { status: "success"; log: string[]; verified: boolean }
  | { status: "error"; log: string[]; error: string };

export async function installNodeRedAuto(appUrl: string): Promise<InstallNodeRedResult> {
  const startedAt = nowIso();
  writeInstallStatus({
    phase: "checking_platform",
    message: "Docker wird geprüft …",
    log: ["Starte Node-RED-Installation …"],
    startedAt,
    updatedAt: startedAt,
    finishedAt: null,
    error: null,
  });

  const reporter: NodeRedProgressReporter = {
    phase: (phase, message) => {
      updateInstallStatus({ phase, message, logLine: message });
    },
    log: (line) => {
      updateInstallStatus({ logLine: line });
    },
  };

  try {
    const result = await startNodeRed(appUrl, reporter);
    if (result.status === "error") {
      updateInstallStatus({
        phase: "error",
        message: result.message,
        error: result.message,
        finishedAt: nowIso(),
        logLine: result.message,
      });
      return { status: "error", log: (await getNodeRedInstallStatus()).log, error: result.message };
    }

    updateInstallStatus({
      phase: "completed",
      message: result.message,
      finishedAt: nowIso(),
      logLine: result.message,
    });
    return {
      status: "success",
      log: (await getNodeRedInstallStatus()).log,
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
    return { status: "error", log: (await getNodeRedInstallStatus()).log, error: message };
  }
}

export { DEFAULT_NODERED_OPTIONS };
