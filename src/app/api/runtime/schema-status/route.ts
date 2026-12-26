import { NextResponse } from "next/server";
import { createOptionalClient } from "@/lib/database/server";
import { getDatabaseRuntimeSettings, requiresDatabaseSetup } from "@/lib/database/runtime.server";

export const dynamic = "force-dynamic";

export async function GET() {
  const settings = await getDatabaseRuntimeSettings();
  const setupOpen = requiresDatabaseSetup(settings) || !settings.schemaStatus.ready;

  const full = {
    installation: settings.schemaStatus.installation,
    pendingMigrationCount: settings.schemaStatus.pendingMigrationCount,
    state: settings.schemaStatus.state,
    ready: settings.schemaStatus.ready,
    stackReady: Boolean(settings.anonKey?.trim() && settings.serviceRoleKey?.trim()),
    lastError: settings.schemaStatus.lastError,
  };

  if (setupOpen) {
    return NextResponse.json(full, {
      headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
    });
  }

  const supabase = await createOptionalClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!user) {
    return NextResponse.json(
      {
        ready: settings.schemaStatus.ready,
        state: settings.schemaStatus.state,
      },
      {
        headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
      },
    );
  }

  return NextResponse.json(full, {
    headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
  });
}
