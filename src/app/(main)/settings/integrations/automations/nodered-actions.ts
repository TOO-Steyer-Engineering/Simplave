"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import {
  getNodeRedStatus,
  requireAutomationsAdmin,
  resumeExistingNodeRed,
  startNodeRed,
  stopNodeRed,
  type NodeRedActionResult,
  type NodeRedStatus,
} from "@/lib/automations/nodered.server";

const FORBIDDEN: NodeRedActionResult = {
  status: "error",
  message: "Keine Berechtigung für die Verwaltung von Automationen.",
};

async function resolveAppUrl(): Promise<string> {
  const fromEnv = (process.env.EASYERP_APP_URL
    ?? process.env.NEXT_PUBLIC_APP_URL
    ?? process.env.NEXT_PUBLIC_SITE_URL
    ?? ""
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

export async function getNodeRedStatusAction(): Promise<NodeRedStatus | { error: "forbidden" }> {
  const guard = await requireAutomationsAdmin();
  if (!guard.ok) return { error: "forbidden" };
  return getNodeRedStatus();
}

export async function startNodeRedAction(): Promise<NodeRedActionResult> {
  const guard = await requireAutomationsAdmin();
  if (!guard.ok) return FORBIDDEN;
  const appUrl = await resolveAppUrl();
  const result = await startNodeRed(appUrl);
  revalidatePath("/settings/integrations/automations", "layout");
  return result;
}

export async function stopNodeRedAction(): Promise<NodeRedActionResult> {
  const guard = await requireAutomationsAdmin();
  if (!guard.ok) return FORBIDDEN;
  const result = await stopNodeRed();
  revalidatePath("/settings/integrations/automations", "layout");
  return result;
}

export async function resumeNodeRedAction(): Promise<NodeRedActionResult> {
  const guard = await requireAutomationsAdmin();
  if (!guard.ok) return FORBIDDEN;
  const result = await resumeExistingNodeRed();
  revalidatePath("/settings/integrations/automations", "layout");
  return result;
}
