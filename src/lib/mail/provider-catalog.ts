import type { MailOAuthProvider } from "@/lib/mail/oauth";

export type MailBackendProvider = "ews" | "imap_smtp" | "microsoft365_graph" | "google_gmail";

export type MailConnectOptionId =
  | "microsoft365_graph"
  | "google_gmail"
  | "ews"
  | "imap_gmail"
  | "imap_outlook"
  | "imap_yahoo"
  | "imap_icloud"
  | "imap_custom";

export type MailConnectOption = {
  id: MailConnectOptionId;
  backend: MailBackendProvider;
  icon: "microsoft" | "google" | "exchange" | "gmail" | "outlook" | "yahoo" | "icloud" | "smtp";
  labelKey: string;
  subKey: string;
  oauth?: MailOAuthProvider;
  imapPreset?: {
    imapHost: string;
    imapPort: number;
    smtpHost: string;
    smtpPort: number;
  };
};

export const MAIL_CONNECT_OPTIONS: MailConnectOption[] = [
  {
    id: "microsoft365_graph",
    backend: "microsoft365_graph",
    icon: "microsoft",
    labelKey: "mail.settings.providerM365",
    subKey: "mail.settings.oneClickConnect",
    oauth: "microsoft",
  },
  {
    id: "google_gmail",
    backend: "google_gmail",
    icon: "google",
    labelKey: "mail.settings.providerGmail",
    subKey: "mail.settings.oneClickConnect",
    oauth: "google",
  },
  {
    id: "ews",
    backend: "ews",
    icon: "exchange",
    labelKey: "mail.settings.providerEws",
    subKey: "mail.settings.manualSetup",
  },
  {
    id: "imap_gmail",
    backend: "imap_smtp",
    icon: "gmail",
    labelKey: "mail.settings.providerGmailImap",
    subKey: "mail.settings.imapPreset",
    imapPreset: {
      imapHost: "imap.gmail.com",
      imapPort: 993,
      smtpHost: "smtp.gmail.com",
      smtpPort: 465,
    },
  },
  {
    id: "imap_outlook",
    backend: "imap_smtp",
    icon: "outlook",
    labelKey: "mail.settings.providerOutlookImap",
    subKey: "mail.settings.imapPreset",
    imapPreset: {
      imapHost: "outlook.office365.com",
      imapPort: 993,
      smtpHost: "smtp.office365.com",
      smtpPort: 587,
    },
  },
  {
    id: "imap_yahoo",
    backend: "imap_smtp",
    icon: "yahoo",
    labelKey: "mail.settings.providerYahoo",
    subKey: "mail.settings.imapPreset",
    imapPreset: {
      imapHost: "imap.mail.yahoo.com",
      imapPort: 993,
      smtpHost: "smtp.mail.yahoo.com",
      smtpPort: 465,
    },
  },
  {
    id: "imap_icloud",
    backend: "imap_smtp",
    icon: "icloud",
    labelKey: "mail.settings.providerIcloud",
    subKey: "mail.settings.imapPreset",
    imapPreset: {
      imapHost: "imap.mail.me.com",
      imapPort: 993,
      smtpHost: "smtp.mail.me.com",
      smtpPort: 587,
    },
  },
  {
    id: "imap_custom",
    backend: "imap_smtp",
    icon: "smtp",
    labelKey: "mail.settings.providerImap",
    subKey: "mail.settings.manualSetup",
  },
];

export function getMailConnectOption(id: MailConnectOptionId): MailConnectOption {
  return MAIL_CONNECT_OPTIONS.find((o) => o.id === id) ?? MAIL_CONNECT_OPTIONS[0];
}

/** OAuth-Rueckleitung: Provider anhand E-Mail oder OAuth-Anbieter erraten. */
export function inferMailConnectOptionIdFromOAuth(
  email: string | null | undefined,
  oauthProvider?: "microsoft" | "google" | null,
): MailConnectOptionId {
  if (oauthProvider === "google") return "google_gmail";
  if (oauthProvider === "microsoft") return "microsoft365_graph";
  const normalized = String(email ?? "").trim().toLowerCase();
  if (normalized.endsWith("@gmail.com") || normalized.endsWith("@googlemail.com")) {
    return "google_gmail";
  }
  return "microsoft365_graph";
}
