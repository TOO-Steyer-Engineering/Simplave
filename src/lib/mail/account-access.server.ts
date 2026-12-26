import "server-only";

import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  mailAccountNeedsSelfClaim,
  mailAccountSendDenial,
  matchPersonalMailboxOwner,
  normalizeAccessMembers,
  resolveAccountUseRole,
  type MailOwnerCandidate,
  type MailShareRole,
  type MailUseRole,
} from "@/lib/mail/account-access";
import { loadMailAccounts } from "@/lib/mail/queries";

export async function loadAccountUseRole(
  supabase: SupabaseClient,
  accountId: string,
): Promise<MailUseRole | null> {
  const { data, error } = await supabase.schema("mail").rpc("account_use_role", {
    p_account_id: accountId,
  });
  if (error) return null;
  if (data === "owner" || data === "member" || data === "reader") return data;
  return null;
}

export async function requireMailAccountUse(
  supabase: SupabaseClient,
  accountId: string,
): Promise<MailUseRole | NextResponse> {
  const role = await loadAccountUseRole(supabase, accountId);
  if (!role) return NextResponse.json({ error: "not found" }, { status: 404 });
  return role;
}

export async function requireMailAccountSend(
  supabase: SupabaseClient,
  accountId: string,
): Promise<MailUseRole | NextResponse> {
  const role = await loadAccountUseRole(supabase, accountId);
  const denial = mailAccountSendDenial(role);
  if (denial === 404) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (denial === 403) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return role as MailUseRole;
}

export async function ensureMailAccountOwner(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string,
  userId: string,
): Promise<void> {
  const { data: account } = await supabase
    .schema("mail")
    .from("email_accounts")
    .select("created_by")
    .eq("id", accountId)
    .maybeSingle();
  if (!account) return;

  const createdBy = (account.created_by as string | null) ?? null;
  if (!createdBy) {
    await supabase
      .schema("mail")
      .from("email_accounts")
      .update({ created_by: userId })
      .eq("id", accountId)
      .is("created_by", null);
  }
  const ownerId = createdBy ?? userId;
  await supabase.schema("mail").from("email_account_members").upsert(
    {
      tenant_id: tenantId,
      account_id: accountId,
      user_id: ownerId,
      role: "owner",
    },
    { onConflict: "account_id,user_id" },
  );
}

export async function claimMailAccountsForCurrentUser(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
): Promise<number> {
  const [accounts, candidates] = await Promise.all([
    loadMailAccounts(supabase, { purpose: "manage", userId }),
    loadMailOwnerMatchCandidates(supabase, tenantId),
  ]);
  let claimed = 0;
  for (const account of accounts) {
    if (!mailAccountNeedsSelfClaim(account)) continue;
    if (account.kind === "personal") {
      if (account.created_by && account.created_by !== userId) continue;
      const matched = matchPersonalMailboxOwner({
        accountEmail: account.email_address,
        accountDisplayName: account.display_name,
        candidates,
      });
      if (matched !== userId) continue;
      await ensureMailAccountOwner(supabase, tenantId, account.id, userId);
      claimed += 1;
      continue;
    }
    if (!account.created_by) {
      await ensureMailAccountOwner(supabase, tenantId, account.id, userId);
    } else {
      await supabase.schema("mail").from("email_account_members").upsert(
        {
          tenant_id: tenantId,
          account_id: account.id,
          user_id: userId,
          role: "member",
        },
        { onConflict: "account_id,user_id" },
      );
    }
    claimed += 1;
  }
  return claimed;
}

export async function loadMailOwnerMatchCandidates(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<MailOwnerCandidate[]> {
  const [profiles, employees] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, display_name, is_active")
      .eq("tenant_id", tenantId)
      .eq("is_active", true),
    supabase
      .from("hr_core_employees")
      .select("user_id, email, work_email, first_name, last_name, is_active")
      .eq("tenant_id", tenantId)
      .not("user_id", "is", null),
  ]);
  const byId = new Map<string, MailOwnerCandidate>();
  const add = (id: string | null, emails: Array<string | null | undefined>, names: Array<string | null | undefined>) => {
    if (!id) return;
    const current = byId.get(id) ?? { id, emails: [], names: [] };
    for (const email of emails) {
      const value = email?.trim();
      if (value && !current.emails.includes(value)) current.emails.push(value);
    }
    for (const name of names) {
      const value = name?.trim();
      if (value && !current.names.includes(value)) current.names.push(value);
    }
    byId.set(id, current);
  };
  for (const row of profiles.data ?? []) {
    add(row.id as string, [row.email as string | null], [row.display_name as string | null]);
  }
  for (const row of employees.data ?? []) {
    if (row.is_active === false) continue;
    const fullName = [row.first_name, row.last_name].filter(Boolean).join(" ");
    add(row.user_id as string, [row.email as string | null, row.work_email as string | null], [fullName]);
  }
  return [...byId.values()];
}

export async function loadMailAccessCandidates(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<Array<{ id: string; displayName: string | null; email: string | null }>> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, email, is_active")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .order("display_name");
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    displayName: (row.display_name as string | null) ?? null,
    email: (row.email as string | null) ?? null,
  }));
}

export function parseShareRole(value: unknown): MailShareRole {
  return value === "member" ? "member" : "reader";
}

export function buildNormalizedAccessRows(input: {
  tenantId: string;
  accountId: string;
  createdBy: string | null;
  shareWithAllUsers: boolean;
  shareWithAllRole: MailShareRole;
  members: Array<{ userId: string; role: MailShareRole }>;
}): Array<{ tenant_id: string; account_id: string; user_id: string; role: MailUseRole }> {
  return normalizeAccessMembers(input).map((row) => ({
    tenant_id: input.tenantId,
    account_id: input.accountId,
    user_id: row.userId,
    role: row.role,
  }));
}

export { resolveAccountUseRole };
