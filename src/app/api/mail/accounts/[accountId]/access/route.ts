import { NextRequest, NextResponse } from "next/server";

import {
  buildNormalizedAccessRows,
  loadMailAccessCandidates,
  parseShareRole,
} from "@/lib/mail/account-access.server";
import { getMailApiContext, isApiError, writeMailAuditEvent } from "@/lib/mail/api-helpers";
import type { MailShareRole } from "@/lib/mail/types";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ accountId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("manage");
  if (isApiError(ctx)) return ctx;
  const { accountId } = await params;

  const { data: account, error } = await ctx.supabase
    .schema("mail")
    .from("email_accounts")
    .select("id, created_by, share_with_all_users, share_with_all_role, email_account_members(user_id, role)")
    .eq("id", accountId)
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 422 });
  if (!account) return NextResponse.json({ error: "not found" }, { status: 404 });

  const [candidates, profiles] = await Promise.all([
    loadMailAccessCandidates(ctx.supabase, ctx.tenantId),
    ctx.supabase
      .from("profiles")
      .select("id, display_name, email")
      .eq("tenant_id", ctx.tenantId),
  ]);
  const profileById = new Map(
    (profiles.data ?? []).map((row) => [
      row.id as string,
      { displayName: (row.display_name as string | null) ?? null, email: (row.email as string | null) ?? null },
    ]),
  );

  const members = ((account.email_account_members as Array<{ user_id: string; role: string }> | null) ?? [])
    .filter((row) => row.role !== "owner")
    .map((row) => ({
      userId: row.user_id,
      role: (row.role === "member" ? "member" : "reader") as MailShareRole,
      displayName: profileById.get(row.user_id)?.displayName ?? null,
      email: profileById.get(row.user_id)?.email ?? null,
    }));

  const createdBy = (account.created_by as string | null) ?? null;
  const ownerProfile = createdBy ? profileById.get(createdBy) : null;

  return NextResponse.json({
    shareWithAllUsers: Boolean(account.share_with_all_users),
    shareWithAllRole: account.share_with_all_role === "member" ? "member" : "reader",
    createdBy,
    connectedByName: ownerProfile?.displayName ?? ownerProfile?.email ?? null,
    members,
    candidates: candidates.filter((c) => c.id !== createdBy),
  });
}

type PutBody = {
  shareWithAllUsers?: boolean;
  shareWithAllRole?: MailShareRole;
  members?: Array<{ userId: string; role: MailShareRole }>;
};

export async function PUT(request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("manage");
  if (isApiError(ctx)) return ctx;
  const { accountId } = await params;

  const body = (await request.json().catch(() => null)) as PutBody | null;
  if (!body) return NextResponse.json({ error: "invalid body" }, { status: 400 });

  const { data: account, error: loadError } = await ctx.supabase
    .schema("mail")
    .from("email_accounts")
    .select("id, created_by")
    .eq("id", accountId)
    .maybeSingle();
  if (loadError) return NextResponse.json({ error: loadError.message }, { status: 422 });
  if (!account) return NextResponse.json({ error: "not found" }, { status: 404 });

  const shareWithAllUsers = Boolean(body.shareWithAllUsers);
  const shareWithAllRole = parseShareRole(body.shareWithAllRole);
  const createdBy = (account.created_by as string | null) ?? null;
  const rows = buildNormalizedAccessRows({
    tenantId: ctx.tenantId,
    accountId,
    createdBy,
    shareWithAllUsers,
    shareWithAllRole,
    members: Array.isArray(body.members) ? body.members : [],
  });

  const { error: updateError } = await ctx.supabase
    .schema("mail")
    .from("email_accounts")
    .update({
      share_with_all_users: shareWithAllUsers,
      share_with_all_role: shareWithAllRole,
    })
    .eq("id", accountId);
  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 422 });

  const { error: deleteError } = await ctx.supabase
    .schema("mail")
    .from("email_account_members")
    .delete()
    .eq("account_id", accountId);
  if (deleteError) return NextResponse.json({ error: deleteError.message }, { status: 422 });

  if (rows.length > 0) {
    const { error: insertError } = await ctx.supabase
      .schema("mail")
      .from("email_account_members")
      .insert(rows);
    if (insertError) return NextResponse.json({ error: insertError.message }, { status: 422 });
  }

  await writeMailAuditEvent(ctx.supabase, {
    tenantId: ctx.tenantId,
    userId: ctx.userId,
    eventType: "account_access_updated",
    accountId,
    payload: { shareWithAllUsers, shareWithAllRole, memberCount: rows.length },
  });

  return NextResponse.json({ ok: true });
}
