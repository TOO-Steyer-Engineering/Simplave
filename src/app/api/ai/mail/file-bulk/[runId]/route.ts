import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

import { fileSuggestJobLastErrorFromRows } from "@/lib/mail/ai/file-suggest-enqueue";
import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { applyFileSuggestProposal } from "@/lib/mail/ai/file-suggest-apply";
import type { MailFileSuggestProposal } from "@/lib/mail/ai/file-suggest";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ runId: string }> };

type PatchBody = {
  action?: "accept" | "reject" | "accept_all" | "cancel";
  suggestionId?: string;
};

type RunRow = {
  id: string;
  account_id: string;
  status: string;
  pending_review_count: number;
};

type SuggestionRow = {
  id: string;
  message_id: string;
  proposed: unknown;
  status: string;
};

async function loadRun(supabase: SupabaseClient, runId: string): Promise<RunRow | null> {
  const { data } = await supabase
    .schema("mail")
    .from("email_ai_file_runs")
    .select("id, account_id, status, pending_review_count")
    .eq("id", runId)
    .maybeSingle();
  return data ?? null;
}

async function decrementPendingReview(supabase: SupabaseClient, run: RunRow): Promise<void> {
  const next = Math.max(0, run.pending_review_count - 1);
  await supabase
    .schema("mail")
    .from("email_ai_file_runs")
    .update({ pending_review_count: next })
    .eq("id", run.id);
}

function asProposal(raw: unknown): MailFileSuggestProposal {
  const p = raw as MailFileSuggestProposal;
  return {
    folderId: p.folderId ?? null,
    tagNames: Array.isArray(p.tagNames) ? p.tagNames : [],
    entityLinks: Array.isArray(p.entityLinks) ? p.entityLinks : [],
    confidence: typeof p.confidence === "number" ? p.confidence : 0,
    reason: typeof p.reason === "string" ? p.reason : "",
  };
}

export async function GET(_request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;
  const { runId } = await params;

  const { data: run, error: runError } = await ctx.supabase
    .schema("mail")
    .from("email_ai_file_runs")
    .select("*")
    .eq("id", runId)
    .maybeSingle();

  if (runError || !run) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const { data: suggestions } = await ctx.supabase
    .schema("mail")
    .from("email_ai_file_suggestions")
    .select("id, message_id, proposed, reason, confidence")
    .eq("run_id", runId)
    .eq("status", "pending");

  const { data: jobs } = await ctx.supabase
    .schema("mail")
    .from("jobs")
    .select("last_error")
    .in("job_type", ["mailbox.file_suggest_run", "message.file_suggest"])
    .filter("payload->>runId", "eq", runId)
    .not("last_error", "is", null)
    .order("created_at", { ascending: false })
    .limit(5);

  return NextResponse.json({
    run,
    suggestions: suggestions ?? [],
    jobLastError: fileSuggestJobLastErrorFromRows(jobs ?? []),
  });
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("write");
  if (isApiError(ctx)) return ctx;
  const { runId } = await params;

  const body = (await request.json().catch(() => null)) as PatchBody | null;
  if (!body?.action) {
    return NextResponse.json({ error: "action required" }, { status: 400 });
  }

  const run = await loadRun(ctx.supabase, runId);
  if (!run) return NextResponse.json({ error: "not found" }, { status: 404 });

  if (body.action === "cancel") {
    await ctx.supabase
      .schema("mail")
      .from("email_ai_file_runs")
      .update({ status: "cancelled", finished_at: new Date().toISOString() })
      .eq("id", runId);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "reject") {
    if (!body.suggestionId) {
      return NextResponse.json({ error: "suggestionId required" }, { status: 400 });
    }
    const { data: suggestion } = await ctx.supabase
      .schema("mail")
      .from("email_ai_file_suggestions")
      .select("id, status")
      .eq("id", body.suggestionId)
      .eq("run_id", runId)
      .maybeSingle();
    if (!suggestion) return NextResponse.json({ error: "suggestion not found" }, { status: 404 });

    await ctx.supabase
      .schema("mail")
      .from("email_ai_file_suggestions")
      .update({ status: "rejected" })
      .eq("id", body.suggestionId);

    if (suggestion.status === "pending") {
      await decrementPendingReview(ctx.supabase, run);
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === "accept") {
    if (!body.suggestionId) {
      return NextResponse.json({ error: "suggestionId required" }, { status: 400 });
    }
    const { data: suggestion } = await ctx.supabase
      .schema("mail")
      .from("email_ai_file_suggestions")
      .select("id, message_id, proposed, status")
      .eq("id", body.suggestionId)
      .eq("run_id", runId)
      .maybeSingle();
    if (!suggestion) return NextResponse.json({ error: "suggestion not found" }, { status: 404 });

    const proposal = asProposal(suggestion.proposed);
    try {
      await applyFileSuggestProposal({
        supabase: ctx.supabase,
        tenantId: ctx.tenantId,
        messageId: suggestion.message_id,
        accountId: run.account_id,
        proposal,
        mode: "accept",
      });
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "apply failed" },
        { status: 500 },
      );
    }

    await ctx.supabase
      .schema("mail")
      .from("email_ai_file_suggestions")
      .update({ status: "accepted" })
      .eq("id", body.suggestionId);

    if (suggestion.status === "pending") {
      await decrementPendingReview(ctx.supabase, run);
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === "accept_all") {
    const { data: pending } = await ctx.supabase
      .schema("mail")
      .from("email_ai_file_suggestions")
      .select("id, message_id, proposed")
      .eq("run_id", runId)
      .eq("status", "pending");

    const rows = (pending ?? []) as SuggestionRow[];
    for (const suggestion of rows) {
      const proposal = asProposal(suggestion.proposed);
      try {
        await applyFileSuggestProposal({
          supabase: ctx.supabase,
          tenantId: ctx.tenantId,
          messageId: suggestion.message_id,
          accountId: run.account_id,
          proposal,
          mode: "accept",
        });
      } catch (error) {
        return NextResponse.json(
          { error: error instanceof Error ? error.message : "apply failed" },
          { status: 500 },
        );
      }
      await ctx.supabase
        .schema("mail")
        .from("email_ai_file_suggestions")
        .update({ status: "accepted" })
        .eq("id", suggestion.id);
    }

    if (rows.length > 0) {
      await ctx.supabase
        .schema("mail")
        .from("email_ai_file_runs")
        .update({ pending_review_count: 0 })
        .eq("id", runId);
    }
    return NextResponse.json({ ok: true, accepted: rows.length });
  }

  return NextResponse.json({ error: "invalid action" }, { status: 400 });
}
