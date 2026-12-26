import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { assembleMailAiContext } from "@/lib/mail/ai/context-assembler";
import { callMailLlm, MailAiUnavailableError } from "@/lib/mail/ai/llm-call";
import {
  contextBlock,
  EXTRACT_JSON_SCHEMA,
  extractPrompt,
  MAIL_SYSTEM_PROMPT,
} from "@/lib/mail/ai/prompts";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Strukturierte Extraktion: Aufgaben, Termine, Ansprechpartner, Risiken,
 * naechste Schritte. Die "Anlegen"-Aktionen laufen danach ueber die normalen
 * ERP-APIs — Geschaeftslogik bleibt im ERP, das LLM schlaegt nur vor.
 */
export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as { messageId?: string } | null;
  if (!body?.messageId) return NextResponse.json({ error: "messageId required" }, { status: 400 });

  try {
    const context = await assembleMailAiContext(ctx.supabase, body.messageId);
    if (!context) return NextResponse.json({ error: "not found" }, { status: 404 });
    const raw = await callMailLlm({
      system: MAIL_SYSTEM_PROMPT + contextBlock(context),
      user: extractPrompt(),
      jsonSchema: EXTRACT_JSON_SCHEMA,
      maxTokens: 800,
    });
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "LLM returned invalid JSON" }, { status: 502 });
    }
    return NextResponse.json({ extraction: parsed });
  } catch (error) {
    const status = error instanceof MailAiUnavailableError ? 503 : 500;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "ai failed" },
      { status },
    );
  }
}
