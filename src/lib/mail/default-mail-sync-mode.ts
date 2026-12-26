export type MailAccountProvider = "ews" | "imap_smtp" | "microsoft365_graph" | "google_gmail";
export type MailAccountSyncMode = "push" | "polling" | "manual";

export function resolveMailAccountSyncMode(
  provider: MailAccountProvider,
  explicit?: MailAccountSyncMode | null,
): MailAccountSyncMode {
  if (explicit === "manual") return "manual";
  if (provider === "microsoft365_graph" || provider === "google_gmail") return "polling";
  return explicit ?? "push";
}
