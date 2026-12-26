"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { listOpenItems } from "@/lib/finance/open-items-service";
import { getTenantAiAssistMode, isAiDraftingEnabled } from "./ai-assist-policy";
import { generateLocalCompletion, LocalLlmError } from "./local-llm-client";
import { insertAiDraft } from "./ai-drafts-service";
import { correctDunningPayerPerspective, parseDunningDraftOutput } from "./parse-dunning-draft";
import { nextDunningLevel } from "./dunning-queue-briefing";
import { loadSentDunningLevelsByCustomer } from "./dunning-queue-briefing.server";
import {
  DOCUMENT_MAIL_PROMPT_VERSION,
  buildDocumentMailDraftPrompt,
  buildInvoiceReminderSubject,
  buildOfferSendSubject,
  buildOrderConfirmationSubject,
} from "./prompts/document-mail";
import type { DocumentTaskType } from "./document-task-types";

export type GenerateDocumentMailDraftResult =
  | { ok: true; draftId: string; subject: string }
  | { ok: false; error: string };

function formatMoneyMinor(minor: number, currency: string): string {
  return `${(minor / 100).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

export async function generateDocumentMailDraft(input: {
  customerId: string;
  documentType: Extract<DocumentTaskType, "invoice" | "offer" | "order">;
  documentId: string;
  customerName?: string;
}): Promise<GenerateDocumentMailDraftResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };

  if (!(await hasPermission(supabase, PERMISSION_KEYS.AI_ASSIST))) {
    return { ok: false, error: "forbidden" };
  }

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const mode = await getTenantAiAssistMode(supabase, tenantId);
  if (!isAiDraftingEnabled(mode)) return { ok: false, error: "ai_disabled_for_tenant" };

  const customerId = input.customerId?.trim();
  const documentId = input.documentId?.trim();
  if (!customerId || !documentId) return { ok: false, error: "document_required" };

  let customerLabel = input.customerName?.trim() ?? "";
  let documentNumber = "";
  let amountLabel = "";
  let dueOrValidLabel: string | undefined;
  /** Nur fuer Rechnungen: naechste Mahnstufe aus der versendeten Historie. */
  let dunningLevel: number | undefined;
  let sentDunningLevels: number[] = [];

  if (input.documentType === "invoice") {
    const items = await listOpenItems(supabase, tenantId, {
      customerId,
      limit: 100,
    });
    const item = items.find((row) => row.id === documentId);
    if (!item) return { ok: false, error: "no_dunning_items" };
    customerLabel = customerLabel || item.customer_name || "Kunde";
    documentNumber = item.invoice_number ?? "Rechnung";
    amountLabel = formatMoneyMinor(item.open_amount_cents, item.currency_code);
    dueOrValidLabel = item.due_date ?? undefined;

    // Mahnstufe aus finance.dunning_notices (status='sent') — dieselbe Quelle
    // und Formel wie die Mahn-Warteschlange. Faellt die Abfrage aus, bleibt es
    // bei Stufe 1: ein zu milder Ton ist harmloser als ein faelschlich
    // verschaerfter.
    try {
      const sentByCustomer = await loadSentDunningLevelsByCustomer(supabase, tenantId, items);
      sentDunningLevels = sentByCustomer.get(customerId) ?? [];
    } catch (err) {
      console.error("[ai] Mahnstufe konnte nicht ermittelt werden", err);
      sentDunningLevels = [];
    }
    dunningLevel = nextDunningLevel(sentDunningLevels);
  } else if (input.documentType === "offer") {
    const { data: offer, error } = await supabase
      .schema("finance")
      .from("offers")
      .select("offer_number, total_gross_minor, currency_code, valid_until, customers(name)")
      .eq("tenant_id", tenantId)
      .eq("id", documentId)
      .maybeSingle();
    if (error || !offer) return { ok: false, error: "document_not_found" };
    const row = offer as {
      offer_number: string;
      total_gross_minor: number;
      currency_code: string;
      valid_until: string | null;
      customers: { name: string } | { name: string }[] | null;
    };
    const cust = Array.isArray(row.customers) ? row.customers[0] : row.customers;
    customerLabel = customerLabel || cust?.name || "Kunde";
    documentNumber = row.offer_number;
    amountLabel = formatMoneyMinor(row.total_gross_minor, row.currency_code);
    dueOrValidLabel = row.valid_until ?? undefined;
  } else {
    const { data: order, error } = await supabase
      .schema("finance")
      .from("orders")
      .select("order_number, total_gross_minor, currency_code, order_date, customers(name)")
      .eq("tenant_id", tenantId)
      .eq("id", documentId)
      .maybeSingle();
    if (error || !order) return { ok: false, error: "document_not_found" };
    const row = order as {
      order_number: string;
      total_gross_minor: number;
      currency_code: string;
      order_date: string | null;
      customers: { name: string } | { name: string }[] | null;
    };
    const cust = Array.isArray(row.customers) ? row.customers[0] : row.customers;
    customerLabel = customerLabel || cust?.name || "Kunde";
    documentNumber = row.order_number;
    amountLabel = formatMoneyMinor(row.total_gross_minor, row.currency_code);
    dueOrValidLabel = row.order_date ?? undefined;
  }

  const { system, prompt } = buildDocumentMailDraftPrompt({
    customerLabel,
    documentType: input.documentType,
    documentNumber,
    amountLabel,
    dueOrValidLabel,
    dunningLevel,
    locale: "de",
  });

  let output: string;
  let model: string | null = null;
  try {
    const result = await generateLocalCompletion({ system, prompt, temperature: 0.2, maxTokens: 900 });
    output = result.text;
    model = result.model;
  } catch (err) {
    if (err instanceof LocalLlmError) return { ok: false, error: `llm_${err.code}` };
    return { ok: false, error: "llm_unknown" };
  }

  output = correctDunningPayerPerspective(output);
  const parsed = parseDunningDraftOutput(output);
  const subject =
    parsed.subject ||
    (input.documentType === "invoice"
      ? buildInvoiceReminderSubject(documentNumber, customerLabel, dunningLevel)
      : input.documentType === "order"
        ? buildOrderConfirmationSubject(documentNumber, customerLabel)
        : buildOfferSendSubject(documentNumber, customerLabel));

  const inserted = await insertAiDraft(supabase, {
    tenantId,
    scope: "document_task",
    entityId: documentId,
    // Nachvollziehbarkeit: der Snapshot haelt ALLES fest, was in den Prompt
    // ging. Zuvor fehlten Faelligkeit und Mahnstufe — damit liess sich im
    // Nachhinein nicht belegen, worauf ein Entwurf beruhte.
    inputSnapshot: {
      documentType: input.documentType,
      documentNumber,
      customerLabel,
      amountLabel,
      dueOrValidLabel: dueOrValidLabel ?? null,
      dunningLevel: dunningLevel ?? null,
      sentDunningLevels,
      promptVersion: DOCUMENT_MAIL_PROMPT_VERSION,
      generatedAt: new Date().toISOString(),
    },
    output,
    model,
    createdBy: user.id,
  });
  if (!inserted.ok) return { ok: false, error: inserted.error };

  revalidatePath("/dashboard/finance");
  return { ok: true, draftId: inserted.id, subject };
}
