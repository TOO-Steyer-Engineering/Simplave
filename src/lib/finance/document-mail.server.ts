import "server-only";

import { getEffectiveCompanyContext } from "@/lib/company/effective-context";
import type { createClient } from "@/lib/database/server";
import { getServerTranslatorForLocale } from "@/i18n/server";
import { formatCurrencyRegional, formatDateRegional, loadEffectiveRegionalSettings } from "@/lib/regional";

import {
  fillFinanceMailTemplate,
  greetingKind,
  resolveFinanceMailText,
  type FinanceMailKind,
  type FinanceMailValues,
} from "./document-mail-template";
import { loadCoreInvoicePayments } from "./core-invoice-payments.server";
import { pdfFileStem } from "./finance-document-pdf";

/** Neue Zahlungsfrist in einer Zahlungserinnerung (Tage ab heute). */
export const REMINDER_NEW_DEADLINE_DAYS = 7;

type Supabase = Awaited<ReturnType<typeof createClient>>;

const MAIL_LOCALES = ["de", "en", "es", "fr", "it", "nl", "pl", "ru"] as const;

export type FinanceDocumentMail = {
  kind: FinanceMailKind;
  documentId: string;
  tenantId: string;
  customerId: string | null;
  /** Bestellung (Einkauf): Lieferant als Empfänger. */
  vendorId: string | null;
  locale: string;
  to: { address: string; name: string | null }[];
  subject: string;
  bodyText: string;
  values: FinanceMailValues;
  fileName: string;
  sender: { name: string; email: string | null };
};

type DocRow = {
  tenantId: string;
  number: string;
  subject: string;
  netMinor: number;
  grossMinor: number;
  currency: string | null;
  date: string | null;
  validUntil: string | null;
  dueDate: string | null;
  customerId: string | null;
  /** Nur Auftragsbestätigung: Bestellnummer des Kunden. */
  customerOrderNumber?: string;
  /** Nur Zahlungserinnerung: offener Betrag (abzüglich Zahlungen). */
  openMinor?: number;
  /** Nur Bestellung (Einkauf): Empfänger ist ein Lieferant. */
  vendorId?: string | null;
};

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

async function loadDoc(supabase: Supabase, kind: FinanceMailKind, id: string): Promise<DocRow | null> {
  const finance = supabase.schema("finance");
  if (kind === "offer") {
    const { data } = await finance
      .from("offers")
      .select("tenant_id, offer_number, subject, total_net_minor, total_gross_minor, currency_code, valid_until, sent_at, created_at, customer_id")
      .eq("id", id)
      .maybeSingle();
    if (!data) return null;
    const r = data as Record<string, unknown>;
    return {
      tenantId: String(r.tenant_id),
      number: text(r.offer_number),
      subject: text(r.subject),
      netMinor: Number(r.total_net_minor ?? 0),
      grossMinor: Number(r.total_gross_minor ?? 0),
      currency: text(r.currency_code) || null,
      date: text(r.sent_at) || text(r.created_at) || null,
      validUntil: text(r.valid_until) || null,
      dueDate: null,
      customerId: text(r.customer_id) || null,
    };
  }
  if (kind === "order") {
    const { data } = await finance
      .from("orders")
      .select("tenant_id, order_number, subject, total_net_minor, total_gross_minor, currency_code, order_date, customer_id, customer_order_number")
      .eq("id", id)
      .maybeSingle();
    if (!data) return null;
    const r = data as Record<string, unknown>;
    return {
      tenantId: String(r.tenant_id),
      number: text(r.order_number),
      subject: text(r.subject),
      netMinor: Number(r.total_net_minor ?? 0),
      grossMinor: Number(r.total_gross_minor ?? 0),
      currency: text(r.currency_code) || null,
      date: text(r.order_date) || null,
      validUntil: null,
      dueDate: null,
      customerId: text(r.customer_id) || null,
      customerOrderNumber: text(r.customer_order_number),
    };
  }
  if (kind === "purchase_order") {
    const { data } = await finance
      .from("purchase_orders")
      .select("tenant_id, po_number, subject, total_net_minor, total_gross_minor, currency_code, order_date, delivery_date, vendor_id")
      .eq("id", id)
      .maybeSingle();
    if (!data) return null;
    const r = data as Record<string, unknown>;
    return {
      tenantId: String(r.tenant_id),
      number: text(r.po_number),
      subject: text(r.subject),
      netMinor: Number(r.total_net_minor ?? 0),
      grossMinor: Number(r.total_gross_minor ?? 0),
      currency: text(r.currency_code) || null,
      date: text(r.order_date) || null,
      validUntil: null,
      dueDate: text(r.delivery_date) || null,
      customerId: null,
      vendorId: text(r.vendor_id) || null,
    };
  }
  if (kind === "invoice" || kind === "reminder") {
    const { data } = await finance
      .from("invoices")
      .select("id, tenant_id, invoice_number, status, subject, total_net_minor, total_gross_minor, currency_code, invoice_date, due_date, customer_id")
      .eq("id", id)
      .maybeSingle();
    if (!data) return null;
    const r = data as Record<string, unknown>;
    const openMinor =
      kind === "reminder"
        ? (
            await loadCoreInvoicePayments(supabase, {
              id: String(r.id),
              tenant_id: String(r.tenant_id),
              invoice_number: text(r.invoice_number) || null,
              status: text(r.status),
              total_gross_minor: Number(r.total_gross_minor ?? 0),
              currency_code: text(r.currency_code) || "EUR",
            })
          ).openMinor
        : undefined;
    return {
      openMinor,
      tenantId: String(r.tenant_id),
      number: text(r.invoice_number),
      subject: text(r.subject),
      netMinor: Number(r.total_net_minor ?? 0),
      grossMinor: Number(r.total_gross_minor ?? 0),
      currency: text(r.currency_code) || null,
      date: text(r.invoice_date) || null,
      validUntil: null,
      dueDate: text(r.due_date) || null,
      customerId: text(r.customer_id) || null,
    };
  }
  return null;
}

function mailLocale(customerLanguage: string, tenantLocale: string): string {
  for (const candidate of [customerLanguage, tenantLocale]) {
    const short = candidate.toLowerCase().slice(0, 2);
    if ((MAIL_LOCALES as readonly string[]).includes(short)) return short;
  }
  return "de";
}

/** Empfänger, Betreff und Text einer Belegmail in der Sprache des Kunden. */
export async function buildFinanceDocumentMail(
  supabase: Supabase,
  kind: FinanceMailKind,
  documentId: string,
  userId: string,
): Promise<FinanceDocumentMail | null> {
  const doc = await loadDoc(supabase, kind, documentId);
  if (!doc) return null;

  const [customerRes, contactRes, settingsRes, profileRes, company, regional] = await Promise.all([
    // Empfänger: Kunde, bei der Bestellung (Einkauf) der Lieferant.
    doc.vendorId
      ? supabase
          .schema("finance")
          .from("vendors")
          .select("name, legal_name, email, default_language_code")
          .eq("id", doc.vendorId)
          .maybeSingle()
      : doc.customerId
        ? supabase
            .schema("finance")
            .from("customers")
            .select("name, legal_name, email, invoice_email, default_language_code")
            .eq("id", doc.customerId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    doc.vendorId
      ? supabase
          .schema("finance")
          .from("vendor_contacts")
          .select("name, email, salutation, first_name, last_name, is_primary")
          .eq("vendor_id", doc.vendorId)
          .order("is_primary", { ascending: false })
          .order("created_at", { ascending: true })
          .limit(5)
      : doc.customerId
        ? supabase
            .schema("finance")
            .from("customer_contacts")
            .select("name, email, salutation, first_name, last_name, is_primary")
            .eq("customer_id", doc.customerId)
            .order("is_primary", { ascending: false })
            .order("created_at", { ascending: true })
            .limit(5)
        : Promise.resolve({ data: [] }),
    supabase.from("tenant_settings").select("finance_mail_texts, default_locale").eq("tenant_id", doc.tenantId).maybeSingle(),
    supabase.from("profiles").select("display_name, email").eq("id", userId).maybeSingle(),
    getEffectiveCompanyContext({ tenantId: doc.tenantId, consumer: "quote_pdf" }),
    loadEffectiveRegionalSettings(supabase, doc.tenantId),
  ]);

  const customer = (customerRes.data ?? null) as Record<string, unknown> | null;
  const contacts = ((contactRes.data ?? []) as Record<string, unknown>[]).filter((c) => text(c.email) || c.is_primary);
  const contact = contacts[0] ?? null;
  const settings = (settingsRes.data ?? null) as Record<string, unknown> | null;
  const profile = (profileRes.data ?? null) as Record<string, unknown> | null;

  const locale = mailLocale(text(customer?.default_language_code), text(settings?.default_locale));
  const { t } = await getServerTranslatorForLocale(locale);

  const contactName = contact
    ? [text(contact.first_name), text(contact.last_name)].filter(Boolean).join(" ") || text(contact.name)
    : "";
  const lastName = contact ? text(contact.last_name) || contactName.split(/\s+/).pop() || "" : "";
  const kindOfGreeting = lastName ? greetingKind(text(contact?.salutation)) : "neutral";
  const greeting = t(`financeMail.greeting.${kindOfGreeting}`, { name: lastName });

  const money = (minor: number) => formatCurrencyRegional(regional, minor, doc.currency);
  const date = (iso: string | null) => (iso ? formatDateRegional(regional, iso) : "");
  const companyName = company.identity.displayName || company.identity.companyName || company.legalEntity.name || "";
  const senderName = text(profile?.display_name) || text(profile?.email);

  const values: FinanceMailValues = {
    anrede: greeting,
    kunde: text(customer?.legal_name) || text(customer?.name),
    ansprechpartner: contactName,
    belegart: t(`financeMail.settings.kind.${kind}`),
    nummer: doc.number,
    betreff: doc.subject,
    netto: money(doc.netMinor),
    brutto: money(doc.grossMinor),
    datum: date(doc.date),
    gueltig_bis: date(doc.validUntil),
    faellig: date(doc.dueDate),
    offen: doc.openMinor != null ? money(doc.openMinor) : "",
    neue_frist:
      kind === "reminder"
        ? date(new Date(Date.now() + REMINDER_NEW_DEADLINE_DAYS * 86_400_000).toISOString().slice(0, 10))
        : "",
    bestellnummer: doc.customerOrderNumber ?? "",
    absender: senderName,
    firma: companyName,
  };

  const template = resolveFinanceMailText(settings?.finance_mail_texts, kind, locale, {
    subject: t(`financeMail.defaults.${kind}.subject`),
    body: t(`financeMail.defaults.${kind}.body`),
  });

  // Rechnungen zuerst an die Rechnungsadresse, sonst Hauptkontakt, sonst Firmenadresse.
  const candidates: { address: string; name: string | null }[] = [];
  if ((kind === "invoice" || kind === "reminder") && text(customer?.invoice_email)) candidates.push({ address: text(customer?.invoice_email), name: null });
  if (contact && text(contact.email)) candidates.push({ address: text(contact.email), name: contactName || null });
  if (text(customer?.email)) candidates.push({ address: text(customer?.email), name: null });
  const to = candidates.slice(0, 1);

  return {
    kind,
    documentId,
    tenantId: doc.tenantId,
    customerId: doc.customerId,
    vendorId: doc.vendorId ?? null,
    locale,
    to,
    subject: fillFinanceMailTemplate(template.subject, values).split("\n")[0].trim(),
    bodyText: fillFinanceMailTemplate(template.body, values),
    values,
    // Die Zahlungserinnerung hängt die Rechnung an; Dateiname wie beim Rechnungsversand.
    fileName: `${pdfFileStem(kind === "reminder" ? t("financeMail.settings.kind.invoice") : (values.belegart ?? ""), doc.number)}.pdf`,
    sender: { name: senderName, email: text(profile?.email) || null },
  };
}
