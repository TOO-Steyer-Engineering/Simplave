import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError, writeMailAuditEvent } from "@/lib/mail/api-helpers";
import { requireMailAccountSend } from "@/lib/mail/account-access.server";
import { checkRateLimit } from "@/lib/mail/rate-limit";
import { createAndQueueMail, type SendMailParams } from "@/lib/mail/send";
import { financeDocumentMailFiles } from "@/lib/finance/document-mail-files.server";
import { timesheetMailFiles } from "@/lib/self-service/timesheet-mail-files.server";
import { replaceUnsentMessage } from "@/lib/mail/unsent.server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("write");
  if (isApiError(ctx)) return ctx;
  if (!checkRateLimit(ctx.userId, "send")) {
    return NextResponse.json({ error: "rate limited" }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | (SendMailParams & { financeDocuments?: unknown; timesheets?: unknown; replacesMessageId?: unknown })
    | null;
  if (!body?.accountId || !Array.isArray(body.to) || body.to.length === 0) {
    return NextResponse.json({ error: "accountId and to[] required" }, { status: 400 });
  }

  const sendRole = await requireMailAccountSend(ctx.supabase, body.accountId);
  if (sendRole instanceof NextResponse) return sendRole;

  try {
    const { financeDocuments, timesheets, replacesMessageId, ...params } = body;
    const financeFiles = await financeDocumentMailFiles(ctx.supabase, financeDocuments);
    if (financeFiles instanceof Response) return financeFiles;
    const timesheetFiles = await timesheetMailFiles(timesheets);
    if (timesheetFiles instanceof Response) return timesheetFiles;
    const files = [...financeFiles, ...timesheetFiles];
    // „Bearbeiten und senden“ einer nicht gesendeten Mail: Anhänge übernehmen, alte verwerfen.
    const replaces = typeof replacesMessageId === "string" && replacesMessageId ? replacesMessageId : null;
    const result = await createAndQueueMail(
      ctx.supabase,
      { ...params, draftOnly: false },
      files,
      replaces
        ? async (messageId) => {
            const replaced = await replaceUnsentMessage(ctx.supabase, replaces, messageId);
            if (!replaced.ok) throw new Error(`replace failed: ${replaced.error}`);
          }
        : undefined,
    );
    await writeMailAuditEvent(ctx.supabase, {
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      eventType: "email_send_requested",
      messageId: result.messageId,
      accountId: body.accountId,
      payload: { subject: body.subject },
    });
    return NextResponse.json(result, { status: 202 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "send failed" },
      { status: 422 },
    );
  }
}
