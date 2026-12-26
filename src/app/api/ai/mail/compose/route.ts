import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { assembleMailAiContext } from "@/lib/mail/ai/context-assembler";
import { callMailLlm, MailAiUnavailableError } from "@/lib/mail/ai/llm-call";
import {
  composePrompt,
  contextBlock,
  MAIL_SYSTEM_PROMPT,
  type ComposeAction,
} from "@/lib/mail/ai/prompts";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ACTIONS: ComposeAction[] = [
  "write",
  "improve",
  "shorten",
  "translate_de",
  "translate_en",
  "translate",
  "formal",
  "friendly",
];

export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("write");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as {
    action?: ComposeAction;
    draft?: string;
    instruction?: string | null;
    /** Kontext-Nachricht (z. B. bei Antworten) */
    messageId?: string | null;
  } | null;
  if (!body?.action || !ACTIONS.includes(body.action)) {
    return NextResponse.json({ error: "valid action required" }, { status: 400 });
  }
  const draft = (body.draft ?? "").slice(0, 12_000);
  if (!draft.trim() && body.action !== "write") {
    return NextResponse.json({ error: "draft required" }, { status: 400 });
  }

  try {
    const context = body.messageId
      ? await assembleMailAiContext(ctx.supabase, body.messageId)
      : null;
    const text = await callMailLlm({
      system: MAIL_SYSTEM_PROMPT + contextBlock(context),
      user: composePrompt(body.action, draft, body.instruction),
    });
    return NextResponse.json({ text });
  } catch (error) {
    const status = error instanceof MailAiUnavailableError ? 503 : 500;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "ai failed" },
      { status },
    );
  }
}
