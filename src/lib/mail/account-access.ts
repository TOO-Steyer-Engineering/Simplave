/** Reine Zugriffsregeln für Mailkonten (Tests + UI + API-Normalisierung). */

export type MailUseRole = "owner" | "member" | "reader";
export type MailShareRole = "reader" | "member";
export type MailAccessSummaryKind =
  | "nobody"
  | "onlyYou"
  | "onlyConnector"
  | "allRead"
  | "allSend"
  | "people";

export type AccountAccessInput = {
  userId: string;
  createdBy: string | null;
  shareWithAllUsers: boolean;
  shareWithAllRole: MailShareRole;
  memberRole: MailUseRole | null;
};

export function resolveAccountUseRole(input: AccountAccessInput): MailUseRole | null {
  if (input.createdBy && input.userId === input.createdBy) return "owner";
  if (input.memberRole) return input.memberRole;
  if (input.shareWithAllUsers) return input.shareWithAllRole;
  return null;
}

export function canSendAsMailRole(role: MailUseRole | null): boolean {
  return role === "owner" || role === "member";
}

/** HTTP-Status analog Send-Route: unbekannt 404, Leser 403, sonst senden erlaubt. */
export function mailAccountSendDenial(role: MailUseRole | null): 404 | 403 | null {
  if (!role) return 404;
  if (!canSendAsMailRole(role)) return 403;
  return null;
}

export function mailAccountsForPurpose<T extends { use_role?: MailUseRole | null }>(
  accounts: T[],
  purpose: "use" | "manage",
): T[] {
  if (purpose === "manage") return accounts;
  return accounts.filter((account) => account.use_role != null);
}

export type AccessMemberInput = { userId: string; role: MailShareRole };

export function normalizeAccessMembers(input: {
  createdBy: string | null;
  shareWithAllUsers: boolean;
  shareWithAllRole: MailShareRole;
  members: AccessMemberInput[];
}): Array<{ userId: string; role: MailUseRole }> {
  const byUser = new Map<string, MailUseRole>();
  if (input.createdBy) byUser.set(input.createdBy, "owner");

  for (const member of input.members) {
    if (!member.userId || member.userId === input.createdBy) continue;
    if (member.role !== "reader" && member.role !== "member") continue;
    if (input.shareWithAllUsers && member.role === input.shareWithAllRole) continue;
    byUser.set(member.userId, member.role);
  }

  return [...byUser.entries()].map(([userId, role]) => ({ userId, role }));
}

export function mailAccountAccessSummaryKind(input: {
  shareWithAllUsers: boolean;
  shareWithAllRole: MailShareRole;
  memberCountExcludingOwner: number;
  createdBy?: string | null;
  currentUserId?: string | null;
}): MailAccessSummaryKind {
  if (input.shareWithAllUsers) {
    return input.shareWithAllRole === "member" ? "allSend" : "allRead";
  }
  if (input.memberCountExcludingOwner > 0) return "people";
  if (input.createdBy && input.currentUserId && input.createdBy === input.currentUserId) {
    return "onlyYou";
  }
  if (input.createdBy) return "onlyConnector";
  return "nobody";
}

export function mailAccountNeedsSelfClaim(account: { use_role?: MailUseRole | null }): boolean {
  return account.use_role == null;
}

export function mailAccountsForCompose<T extends { status: string; use_role?: MailUseRole | null }>(
  accounts: T[],
): T[] {
  return accounts.filter(
    (account) =>
      (account.status === "active" || account.status === "pending") &&
      canSendAsMailRole(account.use_role ?? null),
  );
}

export function mailAccountEditDialogMode(
  _provider: "ews" | "imap_smtp" | "microsoft365_graph" | "google_gmail",
): "form" {
  return "form";
}

export type MailOwnerCandidate = {
  id: string;
  emails: string[];
  names: string[];
};

function normalizePersonKey(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function emailLocalPartAsName(email: string): string {
  const local = email.split("@")[0] ?? "";
  return normalizePersonKey(local.replace(/[._-]+/g, " "));
}

/** Eindeutiger Login-Nutzer zu einem persönlichen Postfach (E-Mail, sonst Name). */
export function matchPersonalMailboxOwner(input: {
  accountEmail: string;
  accountDisplayName?: string | null;
  candidates: MailOwnerCandidate[];
}): string | null {
  const accountEmail = normalizePersonKey(input.accountEmail);
  const accountName = normalizePersonKey(input.accountDisplayName);
  const localName = emailLocalPartAsName(accountEmail);

  const emailHits = new Set<string>();
  const nameHits = new Set<string>();
  for (const candidate of input.candidates) {
    const emails = candidate.emails.map(normalizePersonKey).filter(Boolean);
    const names = candidate.names.map(normalizePersonKey).filter(Boolean);
    if (accountEmail && emails.includes(accountEmail)) emailHits.add(candidate.id);
    if (accountName && names.includes(accountName)) nameHits.add(candidate.id);
    if (localName && names.includes(localName)) nameHits.add(candidate.id);
  }
  if (emailHits.size === 1) return [...emailHits][0] ?? null;
  if (emailHits.size > 1) return null;
  if (nameHits.size === 1) return [...nameHits][0] ?? null;
  return null;
}
