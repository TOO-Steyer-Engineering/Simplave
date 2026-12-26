import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { assembleMailAiContext } from "@/lib/mail/ai/context-assembler";
import { loadFileSuggestCatalog } from "@/lib/mail/ai/file-suggest-catalog";
import {
  sanitizeFileSuggestProposal,
  shouldAutoApplyFileSuggest,
} from "@/lib/mail/ai/file-suggest";
import { callMailLlm, MailAiUnavailableError } from "@/lib/mail/ai/llm-call";
import {
  contextBlock,
  FILE_SUGGEST_JSON_SCHEMA,
  fileSuggestPrompt,
  MAIL_SYSTEM_PROMPT,
} from "@/lib/mail/ai/prompts";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const DEFAULT_AUTO_THRESHOLD = 0.9;

export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as { messageId?: string } | null;
  if (!body?.messageId) return NextResponse.json({ error: "messageId required" }, { status: 400 });

  try {
    const [catalog, context] = await Promise.all([
      loadFileSuggestCatalog(ctx.supabase, body.messageId, ctx.tenantId),
      assembleMailAiContext(ctx.supabase, body.messageId),
    ]);
    if (!catalog || !context) {
      return NextResponse.json({ error: "not found" }, { status: 404 });
    }

    const raw = await callMailLlm({
      system: MAIL_SYSTEM_PROMPT + contextBlock(context),
      user: [
        fileSuggestPrompt(),
        "\n\nABLEGE-KATALOG (JSON):\n",
        JSON.stringify(catalog, null, 1),
      ].join(""),
      jsonSchema: FILE_SUGGEST_JSON_SCHEMA,
      jsonSchemaName: "mail_file_suggest",
      maxTokens: 800,
    });

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "LLM returned invalid JSON" }, { status: 502 });
    }

    const proposal = sanitizeFileSuggestProposal(parsed, catalog);

    const { data: settings } = await ctx.supabase
      .schema("mail")
      .from("email_settings")
      .select("auto_assign_min_confidence")
      .maybeSingle();
    const autoThreshold = Number(settings?.auto_assign_min_confidence ?? DEFAULT_AUTO_THRESHOLD);

    const folderRole = proposal.folderId
      ? (catalog.folders.find((folder) => folder.id === proposal.folderId)?.role ?? null)
      : null;
    const autoApply = shouldAutoApplyFileSuggest(proposal, autoThreshold, folderRole);

    return NextResponse.json({ proposal, autoApply });
  } catch (error) {
    const status = error instanceof MailAiUnavailableError ? 503 : 500;
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "ai failed" },
      { status },
    );
  }
}
