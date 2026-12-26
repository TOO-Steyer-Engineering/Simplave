"use server";

/**
 * Node-RED-Aktionen fuer den Setup-Assistenten (pre-auth Wizard-Kontext,
 * wie die uebrigen configure-Actions). Ersetzt den Legacy-n8n-Installer —
 * das Projekt nutzt Node-RED (Apache 2.0) als Automations-Engine.
 */

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import {
  getNodeRedStatus,
  resumeExistingNodeRed,
  stopNodeRed,
  testNodeRedConnection,
  type NodeRedActionResult,
  type NodeRedStatus,
} from "@/lib/automations/nodered.server";
import { getRuntimeNodeRedConfig } from "@/lib/database/runtime.server";
import { DEFAULT_NODERED_OPTIONS } from "@/lib/runtime/docker.server";
import {
  buildNodeRedManualInstructions,
  detectPlatform,
  getNodeRedInstallStatus,
  installNodeRedAuto,
  type NodeRedInstallStatus,
  type NodeRedManualInstructions,
} from "@/lib/runtime/nodered-installer.server";

function revalidateAutomationSurfaces() {
  revalidatePath("/configure/database");
  revalidatePath("/settings/integrations/automations");
}

async function resolveAppUrl(): Promise<string> {
  const fromEnv = (
    process.env.EASYERP_APP_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    ""
  ).trim();
  if (fromEnv) return fromEnv.replace(/\/+$/u, "");

  try {
    const hdr = await headers();
    const host = hdr.get("x-forwarded-host") ?? hdr.get("host");
    if (host) {
      const proto = hdr.get("x-forwarded-proto") ?? "http";
      return `${proto}://${host}`.replace(/\/+$/u, "");
    }
  } catch {
    // außerhalb eines Request-Kontexts -> Fallback
  }
  return "http://localhost:3000";
}

export type NodeRedStatusResult = NodeRedStatus & {
  manualInstructions: NodeRedManualInstructions;
  installStatus: NodeRedInstallStatus;
};

export async function getNodeRedWizardStatusAction(): Promise<NodeRedStatusResult> {
  const [status, platform, stored, appUrl, installStatus] = await Promise.all([
    getNodeRedStatus(),
    detectPlatform(),
    getRuntimeNodeRedConfig(),
    resolveAppUrl(),
    getNodeRedInstallStatus(),
  ]);

  const containerName = stored?.containerName?.trim() || DEFAULT_NODERED_OPTIONS.containerName;
  const imageTag = stored?.imageTag?.trim() || DEFAULT_NODERED_OPTIONS.imageTag;
  const port =
    typeof stored?.port === "number" && stored.port > 0 ? stored.port : DEFAULT_NODERED_OPTIONS.port;

  return {
    ...status,
    installStatus,
    manualInstructions: buildNodeRedManualInstructions(platform, {
      containerName,
      imageTag,
      port,
      credentialSecret: stored?.credentialSecret,
      apiToken: stored?.apiToken,
      appUrl,
    }),
  };
}

export async function pollNodeRedInstallStatusAction(): Promise<{
  status: NodeRedInstallStatus;
  running: boolean;
}> {
  const [status, nodeRedStatus] = await Promise.all([
    getNodeRedInstallStatus(),
    getNodeRedStatus(),
  ]);
  return { status, running: nodeRedStatus.running };
}

export type InstallNodeRedActionResult =
  | { status: "success"; message: string; verified: boolean }
  | { status: "error"; message: string };

export async function installNodeRedWizardAction(): Promise<InstallNodeRedActionResult> {
  const appUrl = await resolveAppUrl();
  const result = await installNodeRedAuto(appUrl);
  revalidateAutomationSurfaces();

  if (result.status === "error") {
    return { status: "error", message: result.error };
  }

  return {
    status: "success",
    message: result.verified
      ? "Node-RED wurde installiert und aktiviert."
      : "Installation abgeschlossen, Verbindung konnte aber nicht vollständig verifiziert werden. Bitte Log prüfen.",
    verified: result.verified,
  };
}

export async function startNodeRedWizardAction(): Promise<NodeRedActionResult> {
  const status = await getNodeRedStatus();
  const result =
    status.exists && !status.running
      ? await resumeExistingNodeRed()
      : await installNodeRedWizardAction();
  revalidateAutomationSurfaces();
  if ("verified" in result) {
    return {
      status: result.status,
      message: result.message,
    };
  }
  return result;
}

export async function stopNodeRedWizardAction(): Promise<NodeRedActionResult> {
  const result = await stopNodeRed();
  revalidateAutomationSurfaces();
  return result;
}

export async function setNodeRedEnabledWizardAction(
  enabled: boolean,
): Promise<NodeRedActionResult> {
  if (enabled) {
    const status = await getNodeRedStatus();
    const result =
      status.exists && !status.running
        ? await resumeExistingNodeRed()
        : await installNodeRedWizardAction();
    revalidateAutomationSurfaces();
    if ("verified" in result) {
      return { status: result.status, message: result.message };
    }
    return result;
  }
  return stopNodeRedWizardAction();
}

export async function testNodeRedWizardAction(): Promise<
  { status: "ok"; message: string } | { status: "error"; message: string }
> {
  return testNodeRedConnection();
}
