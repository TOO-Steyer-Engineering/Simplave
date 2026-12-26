import { NextRequest, NextResponse } from "next/server";

import { createServiceRoleClient } from "@/lib/database/server";
import { assembleMailAiContext } from "@/lib/mail/ai/context-assembler";
import { loadFileSuggestCatalog } from "@/lib/mail/ai/file-suggest-catalog";
import { applyFileSuggestProposal } from "@/lib/mail/ai/file-suggest-apply";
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
import { mailServiceBearerOk } from "@/lib/mail/mail-service-token";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const DEFAULT_AUTO_THRESHOLD = 0.9;

type InternalBody = {
  tenantId?: string;
  accountId?: string;
  messageId?: string;
  runId?: string;
};

type RunRow = {
  id: string;
  status: string;
  total_count: number;
  processed_count: number;
  failed_count: number;
};

async function loadRun(
  supabase: Awaited<ReturnType<typeof createServiceRoleClient>>,
  runId: string,
  tenantId: string,
): Promise<RunRow | null> {
  const { data } = await supabase
    .schema("mail")
    .from("email_ai_file_runs")
    .select("id, status, total_count, processed_count, failed_count")
    .eq("id", runId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  return data ?? null;
}

async function incrementFailedAndMaybeFinish(
  supabase: Awaited<ReturnType<typeof createServiceRoleClient>>,
  run: RunRow,
): Promise<void> {
  const failedCount = run.failed_count + 1;
  const updates: Record<string, unknown> = { failed_count: failedCount };
  if (run.processed_count + failedCount >= run.total_count) {
    updates.status = "done";
    updates.finished_at = new Date().toISOString();
  }
  await supabase.schema("mail").from("email_ai_file_runs").update(updates).eq("id", run.id);
}

async function incrementSuccessAndMaybeFinish(
  supabase: Awaited<ReturnType<typeof createServiceRoleClient>>,
  run: RunRow,
  deltas: { autoApplied?: boolean; pendingReview?: boolean },
): Promise<void> {
  const processedCount = run.processed_count + 1;
  const updates: Record<string, unknown> = { processed_count: processedCount };
  if (deltas.autoApplied) {
    const { data: current } = await supabase
      .schema("mail")
      .from("email_ai_file_runs")
      .select("auto_applied_count")
      .eq("id", run.id)
      .single();
    updates.auto_applied_count = (current?.auto_applied_count ?? 0) + 1;
  }
  if (deltas.pendingReview) {
    const { data: current } = await supabase
      .schema("mail")
      .from("email_ai_file_runs")
      .select("pending_review_count")
      .eq("id", run.id)
      .single();
    updates.pending_review_count = (current?.pending_review_count ?? 0) + 1;
  }
  if (processedCount + run.failed_count >= run.total_count) {
    updates.status = "done";
    updates.finished_at = new Date().toISOString();
  }
  await supabase.schema("mail").from("email_ai_file_runs").update(updates).eq("id", run.id);
}

export async function POST(request: NextRequest) {
  if (!(await mailServiceBearerOk(request.headers.get("authorization")))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as InternalBody | null;
  if (!body?.tenantId || !body?.accountId || !body?.messageId || !body?.runId) {
    return NextResponse.json({ error: "tenantId, accountId, messageId, runId required" }, { status: 400 });
  }

  const { tenantId, accountId, messageId, runId } = body;
  const supabase = await createServiceRoleClient();

  const run = await loadRun(supabase, runId, tenantId);
  if (!run) return NextResponse.json({ error: "run not found" }, { status: 404 });

  if (run.status === "cancelled") {
    return NextResponse.json({ skipped: "cancelled" });
  }

  const { data: ownedMessage } = await supabase
    .schema("mail")
    .from("email_messages")
    .select("id")
    .eq("id", messageId)
    .eq("account_id", accountId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!ownedMessage) {
    await incrementFailedAndMaybeFinish(supabase, run);
    return NextResponse.json({ ok: false, failed: true, error: "message not found" });
  }

  const { data: existing } = await supabase
    .schema("mail")
    .from("email_ai_file_suggestions")
    .select("id")
    .eq("run_id", runId)
    .eq("message_id", messageId)
    .maybeSingle();
  if (existing) {
    return NextResponse.json({ skipped: "exists" });
  }

  try {
    const [catalog, context] = await Promise.all([
      loadFileSuggestCatalog(supabase, messageId, tenantId),
      assembleMailAiContext(supabase, messageId),
    ]);
    if (!catalog || !context) {
      await incrementFailedAndMaybeFinish(supabase, run);
      return NextResponse.json({ ok: false, failed: true, error: "not found" });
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
      await incrementFailedAndMaybeFinish(supabase, run);
      return NextResponse.json({ ok: false, failed: true, error: "LLM returned invalid JSON" });
    }

    const proposal = sanitizeFileSuggestProposal(parsed, catalog);

    const { data: settings } = await supabase
      .schema("mail")
      .from("email_settings")
      .select("auto_assign_min_confidence")
      .eq("tenant_id", tenantId)
      .maybeSingle();
    const autoThreshold = Number(settings?.auto_assign_min_confidence ?? DEFAULT_AUTO_THRESHOLD);

    const folderRole = proposal.folderId
      ? (catalog.folders.find((folder) => folder.id === proposal.folderId)?.role ?? null)
      : null;
    const autoApply = shouldAutoApplyFileSuggest(proposal, autoThreshold, folderRole);

    const folderRoleById = new Map(catalog.folders.map((folder) => [folder.id, folder.role]));

    let suggestionStatus: "auto_applied" | "pending" = "pending";
    let autoApplied = false;
    let pendingReview = false;

    const latest = await loadRun(supabase, runId, tenantId);
    if (!latest || latest.status === "cancelled") {
      return NextResponse.json({ skipped: "cancelled" });
    }

    if (autoApply) {
      try {
        await applyFileSuggestProposal({
          supabase,
          tenantId,
          messageId,
          accountId,
          proposal,
          mode: "auto",
          folderRoleById,
        });
        suggestionStatus = "auto_applied";
        autoApplied = true;
      } catch {
        await incrementFailedAndMaybeFinish(supabase, latest);
        return NextResponse.json({ ok: false, failed: true, error: "apply failed" });
      }
    } else {
      pendingReview = true;
    }

    const { error: insertError } = await supabase.schema("mail").from("email_ai_file_suggestions").insert({
      tenant_id: tenantId,
      run_id: runId,
      message_id: messageId,
      proposed: proposal,
      confidence: proposal.confidence,
      status: suggestionStatus,
      reason: proposal.reason,
    });
    if (insertError) {
      await incrementFailedAndMaybeFinish(supabase, latest);
      return NextResponse.json({ ok: false, failed: true, error: insertError.message });
    }

    await incrementSuccessAndMaybeFinish(supabase, latest, {
      autoApplied,
      pendingReview,
    });

    return NextResponse.json({ ok: true, status: suggestionStatus });
  } catch (error) {
    if (error instanceof MailAiUnavailableError) {
      return NextResponse.json(
        { error: error.message },
        { status: 503 },
      );
    }
    await incrementFailedAndMaybeFinish(supabase, run);
    return NextResponse.json({ ok: false, failed: true, error: error instanceof Error ? error.message : "ai failed" });
  }
}
