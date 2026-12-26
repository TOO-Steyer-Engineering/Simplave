import { NextResponse } from "next/server";

import { createOptionalClient } from "@/lib/database/server";
import { getDatabaseRuntimeSettings, requiresDatabaseSetup } from "@/lib/database/runtime.server";
import {
  getOllamaInstallStatus,
  isOllamaContainerRunning,
} from "@/lib/runtime/ollama-installer.server";

export const dynamic = "force-dynamic";

export async function GET() {
  const settings = await getDatabaseRuntimeSettings();
  const setupOpen = requiresDatabaseSetup(settings) || !settings.schemaStatus.ready;
  const supabase = await createOptionalClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!setupOpen && !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const [status, containerRunning] = await Promise.all([
    getOllamaInstallStatus(),
    isOllamaContainerRunning(),
  ]);

  return NextResponse.json(
    {
      phase: status.phase,
      message: status.message,
      log: status.log,
      model: status.model,
      startedAt: status.startedAt,
      updatedAt: status.updatedAt,
      finishedAt: status.finishedAt,
      error: status.error,
      containerRunning,
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    },
  );
}
