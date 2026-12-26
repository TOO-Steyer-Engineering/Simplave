import type { SupabaseClient } from "@supabase/supabase-js";

import type { MailHandoffPrepareInput, MailHandoffPrepareResult } from "./mail-prefill-types";
import { buildDunningSubject, parseDunningDraftOutput } from "./parse-dunning-draft";
import {
  buildInvoiceReminderSubject,
  buildOfferSendSubject,
  buildOrderConfirmationSubject,
} from "./prompts/document-mail";
import { loadCustomerRecipientSources, loadDraftTextById } from "./recipient-history.server";
import { resolveMailRecipients } from "./recipient-resolver";

/**
 * Pure Fallback-Betreff-Logik für den Fall, dass der KI-Entwurf keinen eigenen
 * Betreff liefert (`parsed.subject` leer). Bewusst als eigene, exportierte
 * Funktion ausgelagert, damit sie ohne Supabase-Mock isoliert testbar ist.
 * Verhalten für dunning/offer/invoice unverändert — "order" neu ergänzt (AS1-Review Fix 3).
 */
export function resolveHandoffSubjectFallback(input: {
  kind: MailHandoffPrepareInput["kind"];
  documentType?: MailHandoffPrepareInput["documentType"];
  documentNumber?: string;
  customerName?: string;
  dunningLevel: number;
}): string {
  if (input.kind === "dunning") {
    return buildDunningSubject(input.dunningLevel, input.customerName ?? "Kunde");
  }
  if (input.documentType === "offer") {
    return buildOfferSendSubject(input.documentNumber ?? "Angebot", input.customerName ?? "Kunde");
  }
  if (input.documentType === "order") {
    return buildOrderConfirmationSubject(input.documentNumber ?? "Auftrag", input.customerName ?? "Kunde");
  }
  // Auch der Rechnungs-Fallback staffelt nach Mahnstufe — sonst hiesse eine
  // dritte Mahnung im Betreff weiterhin "Zahlungserinnerung".
  return buildInvoiceReminderSubject(
    input.documentNumber ?? "Rechnung",
    input.customerName ?? "Kunde",
    input.dunningLevel,
  );
}

export async function prepareMailHandoff(
  supabase: SupabaseClient,
  tenantId: string,
  input: MailHandoffPrepareInput,
): Promise<MailHandoffPrepareResult> {
  const blockers: string[] = [];
  const usedFor =
    input.kind === "dunning"
      ? "dunning"
      : input.documentType === "offer"
        ? "offer"
        : "invoice";

  const sources = await loadCustomerRecipientSources(
    supabase,
    tenantId,
    input.customerId,
    usedFor,
  );
  const { to, hints, ccSuggestions } = resolveMailRecipients(sources);
  if (to.length === 0) blockers.push("no_recipient");

  let draftText = input.draftText ?? "";
  if (!draftText && input.draftId) {
    draftText = (await loadDraftTextById(supabase, input.draftId)) ?? "";
  }
  if (!draftText && input.kind === "dunning") blockers.push("no_draft_text");
  if (!draftText && input.kind === "document_send") blockers.push("no_draft_text");

  const parsed = parseDunningDraftOutput(draftText);
  const level = input.dunningLevel ?? 1;
  const subject =
    parsed.subject ||
    resolveHandoffSubjectFallback({
      kind: input.kind,
      documentType: input.documentType,
      documentNumber: input.documentNumber,
      customerName: input.customerName,
      dunningLevel: level,
    });

  return {
    prefill: {
      to,
      subject,
      bodyHtml: parsed.bodyHtml,
      bodyText: parsed.bodyText,
      entityLink: {
        entityType: input.kind === "dunning" ? "customer" : input.documentType ?? "customer",
        entityId: input.documentId ?? input.customerId,
      },
      recipientHints: hints,
      ccSuggestions,
      aiDraftId: input.draftId,
    },
    hints,
    blockers,
    canOpen: blockers.length === 0,
  };
}
