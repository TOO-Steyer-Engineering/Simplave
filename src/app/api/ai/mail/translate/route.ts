import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { translateSegmentsWithLibreTranslate } from "@/lib/mail/ai/libretranslate";
import { MailAiUnavailableError } from "@/lib/mail/ai/llm-call";
import {
  applyTranslatedSegments,
  collectTranslateSegments,
  resolveTranslateLangCode,
} from "@/lib/mail/ai/translate-html";
import { loadMessageDetail } from "@/lib/mail/queries";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SOURCE_HTML_MAX_CHARS = 40000;
const MAX_SEGMENTS = 120;

export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as {
    messageId?: string;
    targetLang?: string;
  } | null;
  if (!body?.messageId) return NextResponse.json({ error: "messageId required" }, { status: 400 });

  const targetLang = resolveTranslateLangCode(body.targetLang);

  try {
    const message = await loadMessageDetail(ctx.supabase, body.messageId);
    if (!message) return NextResponse.json({ error: "not found" }, { status: 404 });

    const sourceHtml =
      message.body_html?.trim() ||
      (message.body_text?.trim() ? `<p>${message.body_text.trim()}</p>` : "");
    if (!sourceHtml) return NextResponse.json({ error: "not found" }, { status: 404 });

    const html = sourceHtml.slice(0, SOURCE_HTML_MAX_CHARS);
    const segments = collectTranslateSegments(html).slice(0, MAX_SEGMENTS);
    if (segments.length === 0) {
      return NextResponse.json({ error: "no text to translate" }, { status: 422 });
    }

    const started = Date.now();
    const translated = await translateSegmentsWithLibreTranslate({
      texts: segments,
      targetLang,
    });
    console.info("[mail.translate]", {
      ms: Date.now() - started,
      segments: segments.length,
      chars: segments.reduce((sum, text) => sum + text.length, 0),
      targetLang,
    });

    return NextResponse.json({
      html: applyTranslatedSegments(html, translated),
    });
  } catch (error) {
    console.error("[mail.translate]", error);
    const status = error instanceof MailAiUnavailableError ? 503 : 500;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "ai failed" },
      { status },
    );
  }
}
