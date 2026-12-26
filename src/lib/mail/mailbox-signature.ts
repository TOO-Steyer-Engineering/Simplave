import type { MailUseRole } from "./account-access";
import type { SignatureContext } from "./signature-placeholders";
import { SIGNATURE_MARKER_ATTR } from "./signature-render";
import type { MailAccount } from "./types";

export type MailboxSignatureDirectoryItem = {
  accountId: string;
  kind: MailAccount["kind"];
  displayName: string;
  emailAddress: string;
  previewHtml: string;
  hasOverride: boolean;
  canEdit: boolean;
  editTarget: "editor" | "sheet" | null;
  /** Firmenvorlage — im Sheet nur Vorschau, nicht editierbar. */
  templateHtml: string | null;
  /** Postfach-Zusatz (`{{personal.block}}`), nicht die Signaturvorlage. */
  overrideHtml: string | null;
  placeholders: Record<string, string>;
};

export type MailboxSignatureAccountRow = {
  id: string;
  kind: MailAccount["kind"];
  display_name: string;
  email_address: string;
  signature_html: string | null;
  created_by: string | null;
  use_role: MailUseRole | null;
};

export function isMailboxSignatureKind(kind: MailAccount["kind"]): boolean {
  return kind === "shared" || kind === "team";
}

export function mailboxSignatureDisplayName(account: {
  display_name: string;
  email_address: string;
}): string {
  const trimmed = account.display_name.trim();
  if (trimmed) return trimmed;
  const at = account.email_address.indexOf("@");
  if (at > 0) return account.email_address.slice(0, at);
  return account.email_address;
}

/** Kontozeile in Auswahllisten: Anzeigename — E-Mail, ohne verdoppelte Adresse. */
export function formatMailAccountOptionLabel(account: {
  display_name: string;
  email_address: string;
}): string {
  const name = (account.display_name ?? "").trim();
  const email = (account.email_address ?? "").trim();
  if (!name || name.toLowerCase() === email.toLowerCase()) return email;
  return `${name} — ${email}`;
}

export function applyMailboxIdentity(
  ctx: SignatureContext,
  account: { display_name: string; email_address: string },
): SignatureContext {
  return {
    profile: {
      displayName: mailboxSignatureDisplayName(account),
      email: account.email_address,
      avatarUrl: null,
    },
    employee: null,
    departmentName: null,
    overrides: null,
    company: ctx.company,
    brand: ctx.brand,
  };
}

export function resolveMailboxSignatureSource(input: {
  kind: MailAccount["kind"];
  signatureHtml: string | null;
  companyTemplateHtml: string | null;
}):
  | { mode: "user" }
  | {
      mode: "mailbox";
      templateHtml: string | null;
      contentHtml: string | null;
      hasOverride: boolean;
    } {
  if (input.kind === "personal") {
    return { mode: "user" };
  }
  const content = input.signatureHtml?.trim() ?? "";
  return {
    mode: "mailbox",
    templateHtml: input.companyTemplateHtml,
    contentHtml: content || null,
    hasOverride: Boolean(content),
  };
}

export function mailboxSignatureRenderMode(input: {
  kind: MailAccount["kind"];
  matchedOwnerId: string | null;
}): { mode: "user"; userId: string } | { mode: "mailbox" } {
  if (isMailboxSignatureKind(input.kind)) return { mode: "mailbox" };
  if (input.matchedOwnerId) return { mode: "user", userId: input.matchedOwnerId };
  return { mode: "mailbox" };
}

export function mailboxSignatureEditTarget(
  account: {
    kind: MailAccount["kind"];
    created_by: string | null;
    use_role: MailUseRole | null;
  },
  userId: string,
  canManage: boolean,
): "editor" | "sheet" | null {
  if (
    account.kind === "personal" &&
    (account.created_by === userId || account.use_role === "owner")
  ) {
    return "editor";
  }
  if (isMailboxSignatureKind(account.kind) && canManage) {
    return "sheet";
  }
  return null;
}

export function replaceSignatureBlock(html: string, nextSignatureHtml: string): string {
  const markerStart = `<div ${SIGNATURE_MARKER_ATTR}`;
  const start = html.indexOf(markerStart);
  if (start < 0) {
    if (!nextSignatureHtml) return html;
    return html + nextSignatureHtml;
  }

  let depth = 0;
  let i = start;
  let end = start;

  while (i < html.length) {
    const nextOpen = html.indexOf("<div", i);
    const nextClose = html.indexOf("</div>", i);
    if (nextClose < 0) break;

    if (nextOpen >= 0 && nextOpen < nextClose) {
      const tagEnd = html.indexOf(">", nextOpen);
      if (tagEnd < 0) break;
      const tag = html.slice(nextOpen, tagEnd + 1);
      if (!/\/>\s*$/.test(tag)) {
        depth++;
      }
      i = tagEnd + 1;
    } else {
      depth--;
      i = nextClose + "</div>".length;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }

  if (end === start) {
    if (!nextSignatureHtml) return html;
    return html + nextSignatureHtml;
  }

  if (!nextSignatureHtml) {
    return html.slice(0, start) + html.slice(end);
  }
  return html.slice(0, start) + nextSignatureHtml + html.slice(end);
}
