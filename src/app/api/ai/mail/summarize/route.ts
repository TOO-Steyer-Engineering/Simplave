import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { callMailLlm, MailAiUnavailableError } from "@/lib/mail/ai/llm-call";
import { MAIL_SUMMARIZE_SYSTEM, summarizePrompt } from "@/lib/mail/ai/prompts";
import { loadMessageDetail } from "@/lib/mail/queries";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const BODY_MAX_CHARS = 4000;

function plainMailBody(message: {
  body_html: string | null;
  body_text: string | null;
  snippet: string | null;
}): string {
  const fromParts =
    message.body_text?.trim() ||
    message.body_html?.replace(/<[^>]+>/g, " ") ||
    message.snippet ||
    "";
  return fromParts.replace(/\s+/g, " ").trim().slice(0, BODY_MAX_CHARS);
}

export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as { messageId?: string } | null;
  if (!body?.messageId) return NextResponse.json({ error: "messageId required" }, { status: 400 });

  const message = await loadMessageDetail(ctx.supabase, body.messageId);
  if (!message) return NextResponse.json({ error: "not found" }, { status: 404 });

  const mailBody = plainMailBody(message);
  if (!mailBody && !message.subject) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  try {
    const text = await callMailLlm({
      system: MAIL_SUMMARIZE_SYSTEM,
      user: summarizePrompt({
        subject: message.subject ?? "",
        from: message.from_name ?? message.from_address,
        body: mailBody,
      }),
      maxTokens: 400,
      temperature: 0.2,
    });
    return NextResponse.json({ text });
  } catch (error) {
    console.error("[mail.summarize]", error);
    if (error instanceof MailAiUnavailableError) {
      const extract = [
        message.subject ? `Betreff: ${message.subject}` : null,
        message.from_name || message.from_address
          ? `Von: ${message.from_name ?? message.from_address}`
          : null,
        mailBody.slice(0, 500) || null,
      ]
        .filter(Boolean)
        .join("\n");
      return NextResponse.json({ text: extract, fallback: true });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "ai failed" },
      { status: 500 },
    );
  }
}
