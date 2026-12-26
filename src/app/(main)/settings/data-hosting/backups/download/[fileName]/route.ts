import { NextResponse } from "next/server";
// Readable wird zur Laufzeit gebraucht (Readable.toWeb) — kein Typ-Import.
import { Readable } from "node:stream";

import { createClient } from "@/lib/database/server";
import { hasPlusAdmin } from "@/lib/plus/adminGate";
import { loadBackupSettings } from "@/lib/backup/settings.server";
import { BACKUP_FILE_PATTERN, createLocalTarget } from "@/lib/backup/targets/local.server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ fileName: string }> },
) {
  if (!(await hasPlusAdmin())) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { fileName } = await context.params;
  if (!BACKUP_FILE_PATTERN.test(fileName)) {
    return NextResponse.json({ error: "invalid_name" }, { status: 400 });
  }

  const supabase = await createClient();
  const settings = await loadBackupSettings(supabase);
  if (!settings.targetPath) {
    return NextResponse.json({ error: "not_configured" }, { status: 404 });
  }

  const stream = await createLocalTarget(settings.targetPath).openRead(fileName);

  return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
