import type { SupabaseClient } from "@supabase/supabase-js";
import { canSendAsMailRole, type MailUseRole } from "@/lib/mail/account-access";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseFinanceSteeringFromEmailAccountId(raw: unknown): string | null {
  const s = String(raw ?? "").trim();
  if (!UUID_RE.test(s)) return null;
  return s;
}

export function pickFinanceSteeringMailFrom(args: {
  accountEmail: string | null | undefined;
  envFrom: string | null | undefined;
}): string | null {
  const account = args.accountEmail?.trim() || "";
  if (account) return account;
  const env = args.envFrom?.trim() || "";
  return env || null;
}

/** Active mailboxes the user may send as — same idea as compose, but pending is excluded. */
export function financeSteeringNotificationFromAccounts<
  T extends { status: string; use_role?: MailUseRole | null },
>(accounts: T[]): T[] {
  return accounts.filter(
    (account) => account.status === "active" && canSendAsMailRole(account.use_role ?? null),
  );
}

export async function lookupActiveMailboxEmail(
  service: SupabaseClient,
  accountId: string | null | undefined,
): Promise<string | null> {
  if (!accountId) return null;
  const { data } = await service
    .schema("mail")
    .from("email_accounts")
    .select("email_address, status")
    .eq("id", accountId)
    .maybeSingle();
  const row = data as { email_address?: string | null; status?: string } | null;
  if (!row || row.status !== "active") return null;
  const email = row.email_address?.trim() ?? "";
  return email || null;
}

export async function resolveFinanceSteeringSendFrom(args: {
  service: SupabaseClient;
  tenantId: string;
  userId: string;
  envFrom?: string | null;
}): Promise<{ from: string; viaMailbox: boolean } | null> {
  const { data } = await args.service
    .from("finance_steering_external_delivery_preferences")
    .select("from_email_account_id")
    .eq("tenant_id", args.tenantId)
    .eq("user_id", args.userId)
    .maybeSingle();
  const accountId =
    (data as { from_email_account_id?: string | null } | null)?.from_email_account_id ?? null;
  const accountEmail = await lookupActiveMailboxEmail(args.service, accountId);
  const from = pickFinanceSteeringMailFrom({
    accountEmail,
    envFrom: args.envFrom ?? process.env.ERP_FINANCE_STEERING_MAIL_FROM,
  });
  if (!from) return null;
  return { from, viaMailbox: Boolean(accountEmail) };
}
