import { NextRequest, NextResponse } from "next/server";

import { requireMailAccountSend } from "@/lib/mail/account-access.server";
import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { loadDrafts } from "@/lib/mail/queries";
import { createAndQueueMail, type SendMailParams } from "@/lib/mail/send";
import { financeDocumentMailFiles } from "@/lib/finance/document-mail-files.server";
import { timesheetMailFiles } from "@/lib/self-service/timesheet-mail-files.server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;
  const drafts = await loadDrafts(ctx.supabase, request.nextUrl.searchParams.get("accountId") ?? undefined);
  return NextResponse.json({ drafts });
}

export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("write");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as (SendMailParams & { financeDocuments?: unknown; timesheets?: unknown }) | null;
  if (!body?.accountId) return NextResponse.json({ error: "accountId required" }, { status: 400 });

  const sendRole = await requireMailAccountSend(ctx.supabase, body.accountId);
  if (sendRole instanceof NextResponse) return sendRole;

  try {
    const { financeDocuments, timesheets, ...params } = body;
    const financeFiles = await financeDocumentMailFiles(ctx.supabase, financeDocuments);
    if (financeFiles instanceof Response) return financeFiles;
    const timesheetFiles = await timesheetMailFiles(timesheets);
    if (timesheetFiles instanceof Response) return timesheetFiles;
    const files = [...financeFiles, ...timesheetFiles];
    const result = await createAndQueueMail(ctx.supabase, { ...params, draftOnly: true }, files);
    return NextResponse.json({ messageId: result.messageId }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "draft failed" },
      { status: 422 },
    );
  }
}
