import { NextRequest, NextResponse } from "next/server";

import { parseAtlasPageContext } from "@/lib/ai/atlas-page-context";
import {
  processAtlasTurn,
  type AtlasFollowUpContext,
  type AtlasTurnResult,
} from "@/lib/ai/atlas-orchestrator.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function errorStatus(error: string): number {
  if (error === "auth") return 401;
  if (error === "forbidden") return 403;
  if (error === "no_tenant") return 400;
  return 500;
}

export async function POST(req: NextRequest): Promise<NextResponse<AtlasTurnResult>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const message =
    typeof (body as { message?: unknown }).message === "string"
      ? (body as { message: string }).message.trim()
      : "";
  if (!message) {
    return NextResponse.json({ ok: false, error: "message_required" }, { status: 400 });
  }

  const pendingFollowUp = (body as { pendingFollowUp?: AtlasFollowUpContext | null }).pendingFollowUp;
  const lastAssistantText =
    typeof (body as { lastAssistantText?: unknown }).lastAssistantText === "string"
      ? (body as { lastAssistantText: string }).lastAssistantText
      : undefined;
  const activeDocumentTask = (body as { activeDocumentTask?: unknown }).activeDocumentTask === true;
  const shortcutId =
    typeof (body as { shortcutId?: unknown }).shortcutId === "string"
      ? (body as { shortcutId: string }).shortcutId.trim()
      : undefined;

  const pageContext = parseAtlasPageContext((body as { pageContext?: unknown }).pageContext);
  const lastEntityLabel =
    typeof (body as { lastEntityLabel?: unknown }).lastEntityLabel === "string"
      ? (body as { lastEntityLabel: string }).lastEntityLabel.trim() || undefined
      : undefined;

  const result = await processAtlasTurn(message, {
    pendingFollowUp,
    lastAssistantText,
    activeDocumentTask,
    shortcutId,
    pageContext,
    lastEntityLabel,
  });
  if (!result.ok) {
    return NextResponse.json(result, { status: errorStatus(result.error) });
  }

  return NextResponse.json(result);
}
