import { NextRequest, NextResponse } from "next/server";

import { createServiceRoleClient } from "@/lib/database/server";
import {
  fileSuggestJobLastErrorFromRows,
  requireMailJobInsert,
} from "@/lib/mail/ai/file-suggest-enqueue";
import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type BulkBody = {
  accountId?: string;
  folderIds?: string[];
};

async function enqueueFileSuggestRunJob(
  tenantId: string,
  accountId: string,
  runId: string,
): Promise<void> {
  const service = await createServiceRoleClient();
  const { error } = await service.schema("mail").from("jobs").insert({
    tenant_id: tenantId,
    account_id: accountId,
    job_type: "mailbox.file_suggest_run",
    payload: { runId },
    priority: 80,
  });
  requireMailJobInsert(error);
}

export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("write");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as BulkBody | null;
  if (!body?.accountId) {
    return NextResponse.json({ error: "accountId required" }, { status: 400 });
  }
  if (!Array.isArray(body.folderIds) || body.folderIds.length === 0) {
    return NextResponse.json({ error: "folderIds required" }, { status: 400 });
  }

  const accountId = body.accountId;
  const folderIds = body.folderIds;

  const { data: account } = await ctx.supabase
    .schema("mail")
    .from("email_accounts")
    .select("id")
    .eq("id", accountId)
    .maybeSingle();
  if (!account) return NextResponse.json({ error: "not found" }, { status: 404 });

  const { data: activeRun } = await ctx.supabase
    .schema("mail")
    .from("email_ai_file_runs")
    .select("id")
    .eq("account_id", accountId)
    .in("status", ["pending", "running"])
    .limit(1)
    .maybeSingle();
  if (activeRun) {
    return NextResponse.json({ error: "run_active", runId: activeRun.id }, { status: 409 });
  }

  const { count } = await ctx.supabase
    .schema("mail")
    .from("email_messages")
    .select("id", { count: "exact", head: true })
    .eq("account_id", accountId)
    .in("folder_id", folderIds)
    .eq("is_draft", false);

  const totalCount = count ?? 0;
  const isEmpty = totalCount === 0;

  const { data: run, error: insertError } = await ctx.supabase
    .schema("mail")
    .from("email_ai_file_runs")
    .insert({
      tenant_id: ctx.tenantId,
      account_id: accountId,
      folder_ids: folderIds,
      total_count: totalCount,
      status: isEmpty ? "done" : "pending",
      created_by: ctx.userId,
      ...(isEmpty ? { finished_at: new Date().toISOString() } : {}),
    })
    .select("id")
    .single();

  if (insertError || !run) {
    return NextResponse.json({ error: insertError?.message ?? "insert failed" }, { status: 422 });
  }

  if (!isEmpty) {
    try {
      await enqueueFileSuggestRunJob(ctx.tenantId, accountId, run.id);
    } catch (error) {
      await ctx.supabase
        .schema("mail")
        .from("email_ai_file_runs")
        .update({ status: "failed", finished_at: new Date().toISOString() })
        .eq("id", run.id);
      const message = error instanceof Error ? error.message : "queue insert failed";
      return NextResponse.json({ error: message }, { status: 503 });
    }
  }

  return NextResponse.json({ runId: run.id });
}

export async function GET(request: NextRequest) {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;

  const accountId = request.nextUrl.searchParams.get("accountId")?.trim() ?? "";
  if (!accountId) {
    return NextResponse.json({ error: "accountId required" }, { status: 400 });
  }

  const { data: account } = await ctx.supabase
    .schema("mail")
    .from("email_accounts")
    .select("id")
    .eq("id", accountId)
    .maybeSingle();
  if (!account) return NextResponse.json({ error: "not found" }, { status: 404 });

  const { data: run } = await ctx.supabase
    .schema("mail")
    .from("email_ai_file_runs")
    .select("*")
    .eq("account_id", accountId)
    .in("status", ["pending", "running"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!run) {
    return NextResponse.json({ run: null, suggestions: [] });
  }

  const { data: suggestions } = await ctx.supabase
    .schema("mail")
    .from("email_ai_file_suggestions")
    .select("id, message_id, proposed, reason, confidence")
    .eq("run_id", run.id)
    .eq("status", "pending");

  const { data: jobs } = await ctx.supabase
    .schema("mail")
    .from("jobs")
    .select("last_error")
    .in("job_type", ["mailbox.file_suggest_run", "message.file_suggest"])
    .filter("payload->>runId", "eq", run.id)
    .not("last_error", "is", null)
    .order("created_at", { ascending: false })
    .limit(5);

  return NextResponse.json({
    run,
    suggestions: suggestions ?? [],
    jobLastError: fileSuggestJobLastErrorFromRows(jobs ?? []),
  });
}
