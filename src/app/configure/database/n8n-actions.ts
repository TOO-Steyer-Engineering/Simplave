"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import {
  getN8nStatus,
  setN8nEnabled,
  testN8nConnection,
  type N8nActionResult,
  type N8nStatus,
} from "@/lib/automations/n8n.server";
import { getEffectiveLocale } from "@/i18n/server";
import { DEFAULT_DOCKER_OPTIONS, DEFAULT_N8N_OPTIONS } from "@/lib/runtime/docker.server";
import {
  buildN8nManualInstructions,
  detectPlatform,
  getN8nInstallStatus,
  installN8nAuto,
  type N8nInstallStatus,
  type N8nManualInstructions,
} from "@/lib/runtime/n8n-installer.server";
import {
  getRuntimeN8nConfig,
  getRuntimeSelfHostedDockerConfig,
} from "@/lib/database/runtime.server";

function revalidateN8nSurfaces() {
  revalidatePath("/", "layout");
  revalidatePath("/configure/database");
  revalidatePath("/settings/integrations/automations");
  revalidatePath("/settings/data-hosting/status");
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

export type N8nStatusResult = N8nStatus & {
  manualInstructions: N8nManualInstructions;
  installStatus: N8nInstallStatus;
};

export async function getN8nStatusAction(): Promise<N8nStatusResult> {
  const [status, platform, stored, dockerCfg, appUrl, installStatus] = await Promise.all([
    getN8nStatus(),
    detectPlatform(),
    getRuntimeN8nConfig(),
    getRuntimeSelfHostedDockerConfig(),
    resolveAppUrl(),
    getN8nInstallStatus(),
  ]);

  let defaultLocale = "en";
  try {
    defaultLocale = (await getEffectiveLocale()).slice(0, 2);
  } catch {
    defaultLocale = "en";
  }

  const containerName = stored?.containerName?.trim() || DEFAULT_N8N_OPTIONS.containerName;
  const imageTag = stored?.imageTag?.trim() || DEFAULT_N8N_OPTIONS.imageTag;
  const port =
    typeof stored?.port === "number" && stored.port > 0 ? stored.port : DEFAULT_N8N_OPTIONS.port;

  return {
    ...status,
    installStatus,
    manualInstructions: buildN8nManualInstructions(platform, {
      containerName,
      imageTag,
      port,
      databaseHost:
        dockerCfg?.containerName?.trim() || DEFAULT_DOCKER_OPTIONS.containerName,
      databaseName: dockerCfg?.databaseName?.trim() || DEFAULT_DOCKER_OPTIONS.databaseName,
      encryptionKey: stored?.encryptionKey,
      dbRolePassword: stored?.dbRolePassword,
      apiToken: stored?.apiToken,
      appUrl,
      defaultLocale,
    }),
  };
}

export async function pollN8nInstallStatusAction(): Promise<{
  status: N8nInstallStatus;
  running: boolean;
}> {
  const [status, n8nStatus] = await Promise.all([getN8nInstallStatus(), getN8nStatus()]);
  return { status, running: n8nStatus.running };
}

export type InstallN8nActionResult =
  | { status: "success"; message: string; verified: boolean }
  | { status: "error"; message: string };

export async function installN8nAction(): Promise<InstallN8nActionResult> {
  const appUrl = await resolveAppUrl();
  const result = await installN8nAuto(appUrl);
  revalidateN8nSurfaces();

  if (result.status === "error") {
    return { status: "error", message: result.error };
  }

  return {
    status: "success",
    message: result.verified
      ? "n8n wurde installiert und aktiviert."
      : "Installation abgeschlossen, Verbindung konnte aber nicht vollständig verifiziert werden. Bitte Log prüfen.",
    verified: result.verified,
  };
}

export type SetN8nEnabledResult =
  | { status: "success"; enabled: boolean }
  | { status: "error"; message: string };

export async function setN8nEnabledAction(enabled: boolean): Promise<SetN8nEnabledResult> {
  const result = await setN8nEnabled(enabled);
  revalidateN8nSurfaces();
  if (result.status === "error") {
    return { status: "error", message: result.message };
  }
  return { status: "success", enabled };
}

export type TestN8nConnectionResult =
  | { status: "ok"; message: string }
  | { status: "error"; message: string };

export async function testN8nConnectionAction(): Promise<TestN8nConnectionResult> {
  return testN8nConnection();
}

/** @deprecated Nur noch für interne Reinstall-Pfade – UI nutzt install/deactivate. */
export async function startN8nAction(): Promise<N8nActionResult> {
  const appUrl = await resolveAppUrl();
  const result = await installN8nAuto(appUrl);
  revalidateN8nSurfaces();
  if (result.status === "error") {
    return { status: "error", message: result.error };
  }
  return {
    status: "success",
    message: result.verified
      ? "n8n wurde installiert und aktiviert."
      : "Installation abgeschlossen, Verbindung konnte aber nicht vollständig verifiziert werden.",
  };
}
