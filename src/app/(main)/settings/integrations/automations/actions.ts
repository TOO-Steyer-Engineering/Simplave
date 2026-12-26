"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import {
  getN8nStatus,
  requireAutomationsAdmin,
  resumeExistingN8n,
  startN8n,
  stopN8n,
  type N8nActionResult,
  type N8nStatus,
} from "@/lib/automations/n8n.server";

const FORBIDDEN: N8nActionResult = {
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

export async function getN8nStatusAction(): Promise<N8nStatus | { error: "forbidden" }> {
  const guard = await requireAutomationsAdmin();
  if (!guard.ok) return { error: "forbidden" };
  return getN8nStatus();
}

export async function startN8nAction(): Promise<N8nActionResult> {
  const guard = await requireAutomationsAdmin();
  if (!guard.ok) return FORBIDDEN;
  const appUrl = await resolveAppUrl();
  const result = await startN8n(appUrl);
  revalidatePath("/settings/integrations/automations");
  revalidatePath("/settings/data-hosting/status");
  revalidatePath("/configure/database");
  return result;
}

export async function stopN8nAction(): Promise<N8nActionResult> {
  const guard = await requireAutomationsAdmin();
  if (!guard.ok) return FORBIDDEN;
  const result = await stopN8n();
  revalidatePath("/settings/integrations/automations");
  revalidatePath("/settings/data-hosting/status");
  revalidatePath("/configure/database");
  return result;
}

export async function resumeN8nAction(): Promise<N8nActionResult> {
  const guard = await requireAutomationsAdmin();
  if (!guard.ok) return FORBIDDEN;
  const result = await resumeExistingN8n();
  revalidatePath("/settings/integrations/automations");
  revalidatePath("/settings/data-hosting/status");
  revalidatePath("/configure/database");
  return result;
}
