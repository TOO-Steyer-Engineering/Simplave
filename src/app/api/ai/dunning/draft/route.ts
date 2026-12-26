import { NextRequest, NextResponse } from "next/server";

import {
  generateDunningDraft,
  type GenerateDunningDraftResult,
} from "@/lib/ai/generate-dunning-draft";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest): Promise<NextResponse<GenerateDunningDraftResult>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const customerId =
    typeof (body as { customerId?: unknown }).customerId === "string"
      ? (body as { customerId: string }).customerId
      : "";
  const levelRaw = (body as { level?: unknown }).level;
  const level = typeof levelRaw === "number" ? levelRaw : undefined;

  if (!customerId) {
    return NextResponse.json({ ok: false, error: "customer_required" }, { status: 400 });
  }

  const result = await generateDunningDraft({ customerId, level });
  if (!result.ok) {
    const status = result.error === "auth" || result.error === "forbidden" ? 403 : 500;
    return NextResponse.json(result, { status });
  }

  return NextResponse.json(result);
}
