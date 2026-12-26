"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { archiveFinanceDocumentPdf } from "@/lib/finance/archive-document-pdf.server";

import { createClient } from "@/lib/database/server";
import { buildFinanceDocumentMail } from "@/lib/finance/document-mail.server";
import {
  isFinanceMailKind,
  templateFromFilledText,
  withFinanceMailText,
  type FinanceMailKind,
  type FinanceMailValues,
} from "@/lib/finance/document-mail-template";
import { loadMailAccounts } from "@/lib/mail/queries";
import { hasAnyPermission, hasPermission } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";

import { prepareOfferForSending, setOfferStatusSent } from "../finance-core-offers/[offerId]/actions";

export type FinanceSendMode = "simplave" | "draft" | "share" | "external";

const SEND_MODES: readonly FinanceSendMode[] = ["simplave", "draft", "share", "external"];

function isSendMode(value: unknown): value is FinanceSendMode {
  return typeof value === "string" && (SEND_MODES as readonly string[]).includes(value);
}

export type PreparedFinanceDocumentSend = {
  ok: true;
  kind: FinanceMailKind;
  documentId: string;
  locale: string;
  to: { address: string; name: string | null }[];
  subject: string;
  bodyText: string;
  values: FinanceMailValues;
  fileName: string;
  /** PDF im Anhang: der Beleg selbst, bei der Zahlungserinnerung die Rechnung. */
  attachKind: "offer" | "order" | "invoice" | "dunning" | "purchase_order";
  customerId: string | null;
  vendorId: string | null;
  /** Postfächer, aus denen der Nutzer senden darf (erstes = Vorschlag). */
  accounts: { id: string; email: string }[];
  mode: FinanceSendMode | null;
  canSaveTemplate: boolean;
};

type Fail = { ok: false; error: string };

/** Versandfertige Daten einer Belegmail; macht ein Angebot vorher versandfertig (Nummer, Schnappschuss). */
export async function prepareFinanceDocumentSend(
  kind: string,
  documentId: string,
): Promise<PreparedFinanceDocumentSend | Fail> {
  if (!isFinanceMailKind(kind)) return { ok: false, error: "financeMail.send.failed" };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { ok: false, error: "financeMail.send.failed" };

  if (kind === "offer") {
    try {
      await prepareOfferForSending(documentId);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      return { ok: false, error: message.startsWith("financeOffers.") ? message : "financeMail.send.failed" };
    }
  }

  const [mail, accounts, profile, canSaveTemplate] = await Promise.all([
    buildFinanceDocumentMail(supabase, kind, documentId, auth.user.id),
    loadMailAccounts(supabase, { purpose: "use", userId: auth.user.id }).catch(() => []),
    supabase.from("profiles").select("finance_send_mode").eq("id", auth.user.id).maybeSingle(),
    hasPermission(supabase, "settings.manage"),
  ]);
  if (!mail) return { ok: false, error: "financeMail.send.failed" };

  const sendable = accounts
    .filter((a) => a.use_role === "owner" || a.use_role === "member" || a.use_role == null)
    .map((a) => ({ id: a.id, email: a.email_address }));
  const mode = (profile.data as { finance_send_mode?: string | null } | null)?.finance_send_mode;

  return {
    ok: true,
    kind,
    documentId,
    locale: mail.locale,
    to: mail.to,
    subject: mail.subject,
    bodyText: mail.bodyText,
    values: mail.values,
    fileName: mail.fileName,
    attachKind: kind === "reminder" ? "invoice" : kind,
    customerId: mail.customerId,
    vendorId: mail.vendorId,
    accounts: sendable,
    mode: isSendMode(mode) ? mode : null,
    canSaveTemplate,
  };
}

/** Beleg als gesendet markieren (nach Mail aus Simplave, eigenem Programm oder ohne Mail). */
export async function markFinanceDocumentSent(kind: string, documentId: string): Promise<{ ok: true } | Fail> {
  const result = await markSentByKind(kind, documentId);
  // Versendete Fassung als PDF in den Vorgangsordner legen (nach der Antwort, blockiert nicht).
  // Die Zahlungserinnerung per Mail ist kein eigener Beleg.
  if (result.ok && kind !== "reminder" && kind !== "purchase_order") after(async () => void (await archiveFinanceDocumentPdf(kind, documentId)));
  return result;
}

async function markSentByKind(kind: string, documentId: string): Promise<{ ok: true } | Fail> {
  if (kind === "invoice") return markInvoiceSent(documentId);
  if (kind === "reminder") return markInvoiceReminderSent(documentId);
  if (kind === "purchase_order") return markPurchaseOrderSent(documentId);
  if (kind === "order") return markOrderSent(documentId);
  if (kind !== "offer") return { ok: false, error: "financeMail.send.failed" };
  try {
    await setOfferStatusSent(documentId);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return { ok: false, error: message.startsWith("financeOffers.") ? message : "financeMail.send.failed" };
  }
  return { ok: true };
}

/**
 * Rechnung ausstellen: Entwurf → versendet (offen), Versanddatum setzen. Auch für alte
 * Rechnungen, die schon außerhalb verschickt wurden („ohne Mail als gesendet markieren“).
 * Danach ist die Rechnung festgeschrieben (Trigger trg_invoice_header_frozen).
 */
async function markInvoiceSent(invoiceId: string): Promise<{ ok: true } | Fail> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { ok: false, error: "financeMail.send.failed" };
  if (!(await hasAnyPermission(supabase, ["finance.write", "finance.manage"]))) {
    return { ok: false, error: "financeMail.send.failed" };
  }
  const { data: inv } = await supabase
    .schema("finance")
    .from("invoices")
    .select("id, status, invoice_number")
    .eq("id", invoiceId)
    .maybeSingle();
  if (!inv) return { ok: false, error: "financeMail.send.failed" };
  if (inv.status !== "draft") return { ok: true };
  const { count } = await supabase
    .schema("finance")
    .from("invoice_items")
    .select("id", { count: "exact", head: true })
    .eq("invoice_id", invoiceId)
    .eq("line_type", "item");
  if (!count) return { ok: false, error: "financeMail.send.invoiceEmpty" };

  const { error } = await supabase
    .schema("finance")
    .from("invoices")
    .update({ status: "sent", sent_at: new Date().toISOString() })
    .eq("id", invoiceId)
    .eq("status", "draft");
  if (error) return { ok: false, error: "financeMail.send.failed" };
  revalidatePath(Routes.finance.invoicesCore);
  revalidatePath(`${Routes.finance.invoicesCore}/${invoiceId}`);
  return { ok: true };
}

/**
 * AB versendet: Status bleibt „offen“ (sie wird abgeschlossen, nicht versendet), aber das erste
 * Versanddatum wird gemerkt; Liste und Belegseite zeigen dann „Versendet“.
 */
async function markOrderSent(orderId: string): Promise<{ ok: true } | Fail> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { ok: false, error: "financeMail.send.failed" };
  if (!(await hasAnyPermission(supabase, ["finance.write", "finance.manage"]))) {
    return { ok: false, error: "financeMail.send.failed" };
  }
  const { error } = await supabase
    .schema("finance")
    .from("orders")
    .update({ sent_at: new Date().toISOString() })
    .eq("id", orderId)
    .is("sent_at", null);
  if (error) return { ok: false, error: "financeMail.send.failed" };
  revalidatePath(Routes.finance.orders);
  revalidatePath(`${Routes.finance.orders}/${orderId}`);
  return { ok: true };
}

/**
 * Zahlungserinnerung per Mail verschickt: an der Rechnung vermerken. „Mahnung erstellen“ schlägt
 * danach Stufe 1 vor; die Rechnung selbst bleibt unverändert (nur dieser Vermerk ist erlaubt).
 */
async function markInvoiceReminderSent(invoiceId: string): Promise<{ ok: true } | Fail> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { ok: false, error: "financeMail.send.failed" };
  if (!(await hasAnyPermission(supabase, ["finance.write", "finance.manage"]))) {
    return { ok: false, error: "financeMail.send.failed" };
  }
  const { error } = await supabase
    .schema("finance")
    .from("invoices")
    .update({ reminder_sent_at: new Date().toISOString() })
    .eq("id", invoiceId);
  if (error) return { ok: false, error: "financeMail.send.failed" };
  revalidatePath(Routes.finance.invoicesCore);
  revalidatePath(`${Routes.finance.invoicesCore}/${invoiceId}`);
  return { ok: true };
}

/** Bestellung (Einkauf) versendet: Entwurf → versendet, Versanddatum beim ersten Mal. */
async function markPurchaseOrderSent(id: string): Promise<{ ok: true } | Fail> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { ok: false, error: "financeMail.send.failed" };
  if (!(await hasAnyPermission(supabase, ["finance.write", "finance.manage"]))) {
    return { ok: false, error: "financeMail.send.failed" };
  }
  const now = new Date().toISOString();
  await supabase.schema("finance").from("purchase_orders").update({ sent_at: now }).eq("id", id).is("sent_at", null);
  const { error } = await supabase
    .schema("finance")
    .from("purchase_orders")
    .update({ status: "sent", updated_at: now })
    .eq("id", id)
    .eq("status", "draft");
  if (error) return { ok: false, error: "financeMail.send.failed" };
  revalidatePath(Routes.finance.purchaseOrders);
  revalidatePath(Routes.finance.purchaseOrder(id));
  return { ok: true };
}

/** Gemerkter Versandweg der angemeldeten Person; null = jedes Mal fragen. */
export async function setFinanceSendMode(mode: FinanceSendMode | null): Promise<{ ok: true } | Fail> {
  if (mode !== null && !isSendMode(mode)) return { ok: false, error: "financeMail.settings.saveFailed" };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { ok: false, error: "financeMail.settings.saveFailed" };
  const { error } = await supabase.from("profiles").update({ finance_send_mode: mode }).eq("id", auth.user.id);
  if (error) return { ok: false, error: "financeMail.settings.saveFailed" };
  revalidatePath(Routes.settings.modules.finance.mailTexts);
  return { ok: true };
}

async function writeMailText(
  kind: FinanceMailKind,
  locale: string,
  text: { subject: string; body: string } | null,
): Promise<{ ok: true } | Fail> {
  const supabase = await createClient();
  if (!(await hasPermission(supabase, "settings.manage"))) return { ok: false, error: "financeMail.settings.readOnly" };
  if (!/^[a-z]{2}$/.test(locale)) return { ok: false, error: "financeMail.settings.saveFailed" };
  const { data: tenantId } = await supabase.rpc("current_tenant_id");
  if (!tenantId) return { ok: false, error: "financeMail.settings.saveFailed" };
  const { data: row } = await supabase
    .from("tenant_settings")
    .select("finance_mail_texts")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const next = withFinanceMailText((row as { finance_mail_texts?: unknown } | null)?.finance_mail_texts, kind, locale, text);
  const { error } = await supabase.from("tenant_settings").update({ finance_mail_texts: next }).eq("tenant_id", tenantId);
  if (error) return { ok: false, error: "financeMail.settings.saveFailed" };
  revalidatePath(Routes.settings.modules.finance.mailTexts);
  return { ok: true };
}

/** Einstellungsseite: Text je Belegart und Sprache speichern; leer = Standardtext. */
export async function saveFinanceMailText(
  kind: string,
  locale: string,
  subject: string,
  body: string,
): Promise<{ ok: true } | Fail> {
  if (!isFinanceMailKind(kind)) return { ok: false, error: "financeMail.settings.saveFailed" };
  return writeMailText(kind, locale, subject.trim() || body.trim() ? { subject, body } : null);
}

/** Aus dem Mailfenster: geänderten Text mit Platzhaltern als neuen Standard speichern. */
export async function saveFinanceMailTextFromMail(
  kind: string,
  locale: string,
  subject: string,
  bodyText: string,
  values: FinanceMailValues,
): Promise<{ ok: true } | Fail> {
  if (!isFinanceMailKind(kind)) return { ok: false, error: "financeMail.compose.templateFailed" };
  return writeMailText(kind, locale, {
    subject: templateFromFilledText(subject, values),
    body: templateFromFilledText(bodyText, values),
  });
}

/** Aktuelle Fassung eines Belegs als PDF in den Vorgangsordner legen (Knopf in „Dateien“). */
export async function archiveFinanceDocumentPdfAction(kind: string, documentId: string): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { ok: false };
  if (!(await hasAnyPermission(supabase, ["finance.write", "finance.manage"]))) return { ok: false };
  return { ok: await archiveFinanceDocumentPdf(kind, documentId) };
}
