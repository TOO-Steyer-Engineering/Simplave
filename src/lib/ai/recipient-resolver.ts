import type { MailRecipient, RecipientHint } from "./mail-prefill-types";
import type { CustomerRecipientSources } from "./recipient-resolver.types";

const norm = (e: string) => e.trim().toLowerCase();

export function resolveMailRecipients(sources: CustomerRecipientSources): {
  to: MailRecipient[];
  hints: RecipientHint[];
  ccSuggestions: RecipientHint[];
} {
  const hints: RecipientHint[] = [];
  const to: MailRecipient[] = [];
  const seen = new Set<string>();

  const pushTo = (email: string, name: string | null | undefined, hint: RecipientHint) => {
    const key = norm(email);
    if (!key || seen.has(key)) return;
    seen.add(key);
    to.push({ address: email.trim(), name: name ?? null });
    hints.push(hint);
  };

  if (sources.invoiceEmail) {
    pushTo(sources.invoiceEmail, null, {
      email: sources.invoiceEmail,
      source: "invoice_email",
      label: "Rechnungsempfänger (Stamm)",
    });
  }

  if (sources.primaryContact?.email) {
    pushTo(sources.primaryContact.email, sources.primaryContact.name, {
      email: sources.primaryContact.email,
      name: sources.primaryContact.name ?? undefined,
      source: "primary_contact",
      label: "Hauptkontakt",
    });
  }

  for (const c of sources.billingContacts) {
    if (!c.email) continue;
    pushTo(c.email, c.name, {
      email: c.email,
      name: c.name ?? undefined,
      source: "role",
      label: c.role ? `Kontakt (${c.role})` : "Kontakt (Buchhaltung)",
    });
  }

  if (sources.customerEmail) {
    pushTo(sources.customerEmail, null, {
      email: sources.customerEmail,
      source: "customer_email",
      label: "Firmen-E-Mail",
    });
  }

  for (const h of sources.historyTo) {
    pushTo(h.email, h.name, {
      email: h.email,
      name: h.name ?? undefined,
      source: "history",
      label: "Aus Versandhistorie",
      lastUsedAt: h.lastUsedAt,
      usedFor: h.usedFor,
    });
  }

  const ccSuggestions: RecipientHint[] = sources.historyCc.map((h) => ({
    email: h.email,
    name: h.name ?? undefined,
    source: "history" as const,
    label: "Cc-Vorschlag (Historie)",
    lastUsedAt: h.lastUsedAt,
  }));

  return { to, hints, ccSuggestions };
}
