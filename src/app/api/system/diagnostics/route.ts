import { NextRequest, NextResponse } from "next/server";

import { getRuntimeMonitoringConfig } from "@/lib/database/runtime.server";
import { diagTokenMatches } from "@/lib/monitoring/diag-token";
import { collectDiagnostics } from "@/lib/monitoring/diagnostics.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Lesender Diagnose-Zugang (Bearer-Token aus Einstellungen → Daten & Hosting → Status).
 * Liefert Betriebszustand ohne Inhalte; ohne eingerichtetes Token immer 401.
 */
export async function GET(request: NextRequest) {
  const monitoring = await getRuntimeMonitoringConfig();
  if (!diagTokenMatches(request.headers.get("authorization"), monitoring.diagTokenHash)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  const diagnostics = await collectDiagnostics();
  return NextResponse.json(diagnostics, { headers: { "cache-control": "no-store" } });
}
