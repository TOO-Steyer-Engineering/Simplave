import "server-only";

import path from "node:path";
import {
  checkDockerAvailability,
  checkPortAvailability,
  DEFAULT_NODERED_OPTIONS,
  dockerContainerExists,
  generateN8nEncryptionKey,
  generatePassword,
  isContainerRunning,
  launchNodeRedContainer,
  startDockerContainer,
  stopNodeRedContainer,
  waitForNodeRedReady,
  type DockerAvailability,
  type PortAvailability,
} from "@/lib/runtime/docker.server";
import {
  getRuntimeNodeRedConfig,
  setRuntimeNodeRedConfig,
  type StoredNodeRedConfig,
} from "@/lib/database/runtime.server";
import { requireAutomationsAdmin } from "@/lib/automations/n8n.server";

export { requireAutomationsAdmin };

/** Pfad-Präfix des App-Auth-Reverse-Proxys, hinter dem der Node-RED-Editor sitzt. */
export const NODERED_PROXY_PREFIX = "/api/automations";

function resolveContainerInfo(stored: StoredNodeRedConfig | null) {
  return {
    containerName: stored?.containerName?.trim() || DEFAULT_NODERED_OPTIONS.containerName,
    imageTag: stored?.imageTag?.trim() || DEFAULT_NODERED_OPTIONS.imageTag,
    port:
      typeof stored?.port === "number" && stored.port > 0
        ? stored.port
        : DEFAULT_NODERED_OPTIONS.port,
  };
}

export type NodeRedStatus = {
  availability: DockerAvailability;
  enabled: boolean;
  running: boolean;
  exists: boolean;
  containerName: string;
  imageTag: string;
  port: number;
  startedAt: string | null;
  portStatus: PortAvailability | null;
  /** Editor-URL hinter dem Auth-Proxy (relativ zur App) — der Expertenmodus. */
  editorPath: string;
};

export async function getNodeRedStatus(): Promise<NodeRedStatus> {
  const [availability, stored] = await Promise.all([
    checkDockerAvailability(),
    getRuntimeNodeRedConfig(),
  ]);
  const info = resolveContainerInfo(stored);
  const running = availability.available ? await isContainerRunning(info.containerName) : false;
  const exists = availability.available ? await dockerContainerExists(info.containerName) : false;
  const portStatus = availability.available
    ? await checkPortAvailability(info.port, info.containerName)
    : null;

  return {
    availability,
    enabled: stored?.enabled === true,
    running,
    exists,
    containerName: info.containerName,
    imageTag: info.imageTag,
    port: info.port,
    startedAt: stored?.startedAt ?? null,
    portStatus,
    editorPath: `${NODERED_PROXY_PREFIX}/`,
  };
}

export type NodeRedActionResult =
  | { status: "success"; message: string }
  | { status: "error"; message: string };

export type NodeRedInstallPhase =
  | "idle"
  | "checking_platform"
  | "starting_container"
  | "waiting_ready"
  | "verifying"
  | "completed"
  | "error";

export type NodeRedProgressReporter = {
  phase: (phase: NodeRedInstallPhase, message: string) => void;
  log: (line: string) => void;
};

/**
 * Übersetzt eine browserseitige App-URL in eine aus dem Container erreichbare
 * URL (localhost -> host.docker.internal), identisch zum n8n-Baustein.
 */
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

export async function startNodeRed(
  appUrl: string,
  progress?: NodeRedProgressReporter,
): Promise<NodeRedActionResult & { verified?: boolean }> {
  progress?.phase("checking_platform", "Docker wird geprüft …");
  progress?.log("Prüfe Docker-Verfügbarkeit …");
  const availability = await checkDockerAvailability();
  if (!availability.available) {
    return {
      status: "error",
      message: availability.reason ?? "Docker wurde auf diesem System nicht gefunden.",
    };
  }

  const stored = await getRuntimeNodeRedConfig();
  const info = resolveContainerInfo(stored);
  const credentialSecret = stored?.credentialSecret?.trim() || generateN8nEncryptionKey();
  const apiToken = stored?.apiToken?.trim() || generatePassword();

  const settingsHostPath = path.join(process.cwd(), "automations", "nodered", "settings.js");
  const customNodesHostPath = path.join(process.cwd(), "automations", "nodered-nodes");
  const apiBaseUrl = toContainerReachableUrl(appUrl);

  progress?.phase("starting_container", "Node-RED-Container wird gestartet …");
  progress?.log(`Starte Container ${info.containerName} (${info.imageTag}) …`);
  try {
    await launchNodeRedContainer({
      containerName: info.containerName,
      imageTag: info.imageTag,
      port: info.port,
      credentialSecret,
      settingsHostPath,
      customNodesHostPath,
      apiBaseUrl,
      apiToken,
    });
  } catch (error) {
    return {
      status: "error",
      message: `Der Node-RED-Container konnte nicht gestartet werden: ${
        error instanceof Error ? error.message : String(error)
      }`,
    };
  }

  progress?.phase("waiting_ready", "Warte, bis Node-RED bereit ist …");
  progress?.log("Warte auf Node-RED HTTP-Endpunkt …");
  try {
    await waitForNodeRedReady({ containerName: info.containerName, port: info.port });
  } catch (error) {
    return {
      status: "error",
      message: `Node-RED wurde nicht rechtzeitig bereit: ${
        error instanceof Error ? error.message : String(error)
      }`,
    };
  }

  await setRuntimeNodeRedConfig({
    enabled: true,
    containerName: info.containerName,
    imageTag: info.imageTag,
    port: info.port,
    credentialSecret,
    apiToken,
    startedAt: new Date().toISOString(),
  });

  progress?.phase("verifying", "Installation wird verifiziert …");
  progress?.log("Prüfe Admin-API /flows …");
  let verified = false;
  try {
    const res = await fetch(`http://127.0.0.1:${info.port}/flows`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    verified = res.ok;
  } catch {
    verified = false;
  }

  return {
    status: "success",
    message: "Node-RED läuft und ist über die App erreichbar.",
    verified,
  };
}

export async function stopNodeRed(): Promise<NodeRedActionResult> {
  const stored = await getRuntimeNodeRedConfig();
  const info = resolveContainerInfo(stored);
  try {
    await stopNodeRedContainer(info.containerName);
  } catch (error) {
    return {
      status: "error",
      message: `Node-RED konnte nicht gestoppt werden: ${
        error instanceof Error ? error.message : String(error)
      }`,
    };
  }
  await setRuntimeNodeRedConfig({ ...(stored ?? {}), enabled: false });
  return { status: "success", message: "Node-RED wurde gestoppt." };
}

/** Reaktiviert einen vorhandenen, gestoppten Container (Volume + Flows bleiben). */
export async function resumeExistingNodeRed(): Promise<NodeRedActionResult> {
  const stored = await getRuntimeNodeRedConfig();
  const info = resolveContainerInfo(stored);
  if (!(await dockerContainerExists(info.containerName))) {
    return { status: "error", message: "Kein vorhandener Node-RED-Container gefunden." };
  }
  try {
    await startDockerContainer(info.containerName);
    await waitForNodeRedReady({ containerName: info.containerName, port: info.port });
  } catch (error) {
    return {
      status: "error",
      message: `Node-RED konnte nicht reaktiviert werden: ${
        error instanceof Error ? error.message : String(error)
      }`,
    };
  }
  await setRuntimeNodeRedConfig({ ...(stored ?? {}), enabled: true });
  return { status: "success", message: "Node-RED wurde reaktiviert." };
}

export async function testNodeRedConnection(): Promise<
  { status: "ok"; message: string } | { status: "error"; message: string }
> {
  const status = await getNodeRedStatus();
  if (!status.running) {
    return {
      status: "error",
      message: "Der Node-RED-Container läuft nicht. Bitte installieren oder aktivieren.",
    };
  }
  try {
    const res = await fetch(`http://127.0.0.1:${status.port}/flows`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return { status: "error", message: `Admin-API-Check fehlgeschlagen (HTTP ${res.status}).` };
    }
    return { status: "ok", message: "Verbindung zu Node-RED erfolgreich." };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

// ─────────────────────────────────────────────────────
// Node-RED Admin API (serverseitig, nur Loopback) — Grundlage des
// Easy-Modus: Flows anlegen/aktualisieren/löschen, Deploys auslösen.
// ─────────────────────────────────────────────────────

export class NodeRedAdminError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function adminFetch(pathname: string, init?: RequestInit): Promise<Response> {
  const stored = await getRuntimeNodeRedConfig();
  const info = resolveContainerInfo(stored);
  // Aktiv, wenn Config es sagt ODER der Container tatsächlich läuft. Letzteres
  // deckt den Fall ab, dass Node-RED läuft, aber das enabled-Flag (noch) fehlt
  // (z. B. Start außerhalb des UI-Flows / Migration von n8n).
  if (stored?.enabled !== true && !(await isContainerRunning(info.containerName))) {
    throw new NodeRedAdminError(503, "Node-RED ist nicht aktiviert.");
  }
  const res = await fetch(`http://127.0.0.1:${info.port}${pathname}`, {
    cache: "no-store",
    ...init,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    signal: AbortSignal.timeout(15000),
  });
  return res;
}

export type NodeRedFlowNode = Record<string, unknown> & { id: string; type: string };
export type NodeRedFlowTab = {
  id?: string;
  label: string;
  info?: string;
  disabled?: boolean;
  nodes: NodeRedFlowNode[];
};

/** Legt einen neuen Flow-Tab an und liefert dessen ID. */
export async function createNodeRedFlow(flow: NodeRedFlowTab): Promise<string> {
  const res = await adminFetch("/flow", { method: "POST", body: JSON.stringify(flow) });
  if (!res.ok) {
    throw new NodeRedAdminError(res.status, await safeErrorText(res));
  }
  const json = (await res.json()) as { id?: string };
  if (!json.id) throw new NodeRedAdminError(500, "Node-RED lieferte keine Flow-ID.");
  return json.id;
}

/** Ersetzt einen Flow-Tab vollständig (Deploy des einzelnen Flows). */
export async function updateNodeRedFlow(flowId: string, flow: NodeRedFlowTab): Promise<void> {
  const res = await adminFetch(`/flow/${encodeURIComponent(flowId)}`, {
    method: "PUT",
    body: JSON.stringify({ ...flow, id: flowId }),
  });
  if (!res.ok) {
    throw new NodeRedAdminError(res.status, await safeErrorText(res));
  }
}

export async function deleteNodeRedFlow(flowId: string): Promise<void> {
  const res = await adminFetch(`/flow/${encodeURIComponent(flowId)}`, { method: "DELETE" });
  if (!res.ok && res.status !== 404) {
    throw new NodeRedAdminError(res.status, await safeErrorText(res));
  }
}

/** Liest einen einzelnen Flow-Tab (inkl. Nodes) — für die Advanced-Erkennung. */
export async function getNodeRedFlow(flowId: string): Promise<NodeRedFlowTab | null> {
  const res = await adminFetch(`/flow/${encodeURIComponent(flowId)}`);
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new NodeRedAdminError(res.status, await safeErrorText(res));
  }
  return (await res.json()) as NodeRedFlowTab;
}

async function safeErrorText(res: Response): Promise<string> {
  try {
    const text = await res.text();
    return text.slice(0, 300) || `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}
