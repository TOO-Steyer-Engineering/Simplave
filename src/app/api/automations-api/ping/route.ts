import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const denied = await requireAutomationApiToken(req);
  if (denied) return denied;
  return NextResponse.json({
    ok: true,
    service: "easyerp-automations-api",
    version: 1,
  });
}
