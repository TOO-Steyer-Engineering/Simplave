import { NextRequest, NextResponse } from "next/server";

import { getRuntimeMonitoringConfig } from "@/lib/database/runtime.server";
import { mailServiceBearerOk } from "@/lib/mail/mail-service-token";
import { diagTokenMatches } from "@/lib/monitoring/diag-token";
import { runMailSmokeTest } from "@/lib/monitoring/mail-smoke.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 180;

/** Versandprüfung (Deploy-Skript mit Dienst-Token, oder Diagnose-Zugang). */
export async function POST(request: NextRequest) {
  const header = request.headers.get("authorization");
  const monitoring = await getRuntimeMonitoringConfig();
  if (!(await mailServiceBearerOk(header)) && !diagTokenMatches(header, monitoring.diagTokenHash)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { label?: unknown };
  const label = typeof body.label === "string" ? body.label.slice(0, 80) : undefined;
  const result = await runMailSmokeTest({ label });
  return NextResponse.json(result, { status: result.ok || result.status === "not_configured" ? 200 : 503 });
}
