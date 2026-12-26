import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { loadMailMessages } from "@/lib/mail/queries";
import { checkRateLimit } from "@/lib/mail/rate-limit";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;

  const sp = request.nextUrl.searchParams;
  const query = sp.get("q") ?? undefined;
  if (query && !checkRateLimit(ctx.userId, "search")) {
    return NextResponse.json({ error: "rate limited" }, { status: 429 });
  }

  const folderIds = (sp.get("folderIds") ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
    .slice(0, 50);

  const result = await loadMailMessages(ctx.supabase, {
    accountId: sp.get("accountId") ?? undefined,
    folderId: sp.get("folderId") ?? undefined,
    folderIds: folderIds.length > 0 ? folderIds : undefined,
    query,
    unreadOnly: sp.get("unread") === "1",
    flaggedOnly: sp.get("flagged") === "1",
    linkStatus: (sp.get("linkStatus") as "unassigned" | "suggested" | "linked" | null) ?? undefined,
    tag: sp.get("tag") ?? undefined,
    sort: (["newest", "oldest", "sender"] as const).find((v) => v === sp.get("sort")),
    sinceDays: Number(sp.get("since") ?? 0) || undefined,
    party: sp.get("party")?.slice(0, 80) || undefined,
    hasAttachments: sp.get("attachments") === "1",
    customerId: UUID.test(sp.get("customerId") ?? "") ? sp.get("customerId")! : undefined,
    orderId: UUID.test(sp.get("orderId") ?? "") ? sp.get("orderId")! : undefined,
    limit: Math.min(Math.max(Number(sp.get("limit") ?? 50), 1), 200),
    offset: Math.max(Number(sp.get("offset") ?? 0), 0),
  });

  return NextResponse.json(result);
}
