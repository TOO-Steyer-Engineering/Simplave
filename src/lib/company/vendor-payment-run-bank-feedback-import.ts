/**
 * VPBI-02: Preview- und Import-Service für internen Bank-Feedback-JSON-Import.
 * Kein DB-Zugriff im Preview; Import nutzt bestehendes VPBR-Reconciliation-Modell.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  parseVendorPaymentRunBankFeedbackImportPayload,
  type VendorPaymentRunBankFeedbackImportPayload,
  type VendorPaymentRunBankFeedbackImportEvent,
  type VendorPaymentRunBankFeedbackImportPreview,
  type BankFeedbackImportPreviewEvent,
  type DuplicateState,
  type ImportEventError,
  isBankFeedbackImportItemEvent,
  VPBI_ERROR_CODES,
} from "./vendor-payment-run-bank-feedback-import-types";
import { createReconciliationEvent } from "./vendor-payment-run-reconciliation";
import type { ReconciliationEventType, ReconciliationSourceType } from "./vendor-payment-run-reconciliation-types";

/** VPBI-07: Run-Status, für die Import erlaubt ist. Nicht draft, nicht cancelled. */
const IMPORT_ALLOWED_STATUSES = ["validated", "exported"] as const;

/** Mapping Import event_type → VPBR event_type. */
const IMPORT_TO_VPBR_EVENT: Record<
  VendorPaymentRunBankFeedbackImportEvent["event_type"],
  ReconciliationEventType
> = {
  submission_confirmed: "submitted_confirmation",
  item_executed: "booking_confirmed",
  item_failed: "booking_failed",
  item_returned: "booking_returned",
  run_partially_executed: "reconciliation_note",
  run_executed: "reconciliation_note",
  run_failed: "reconciliation_note",
  run_reversed: "reconciliation_note",
};

/** VPBI-04: Duplikat-Schlüssel (VPBR-konform) für deterministische Erkennung. */
function duplicateKeyForImport(
  runId: string,
  ev: VendorPaymentRunBankFeedbackImportEvent,
  itemId: string | null
): string {
  const vpbrType = IMPORT_TO_VPBR_EVENT[ev.event_type];
  const parts = [
    runId,
    itemId ?? "",
    vpbrType,
    ev.booking_date ?? "",
    String(ev.amount ?? ""),
    ev.bank_reference ?? "",
    ev.external_reference ?? "",
  ];
  return parts.join("|");
}

function duplicateKeyForExisting(
  runId: string,
  runItemId: string | null,
  eventType: string,
  bookingDate: string | null,
  amount: number | null,
  bankReference: string | null,
  externalReference: string | null
): string {
  const parts = [
    runId,
    runItemId ?? "",
    eventType,
    bookingDate ?? "",
    String(amount ?? ""),
    bankReference ?? "",
    externalReference ?? "",
  ];
  return parts.join("|");
}

/** Preview: Kein DB-Schreibzugriff, nur Validierung und Referenz-Prüfung. */
export async function previewVendorPaymentRunBankFeedbackImport(
  supabase: SupabaseClient,
  tenantId: string,
  jsonString: string
): Promise<VendorPaymentRunBankFeedbackImportPreview> {
  const parseResult = parseVendorPaymentRunBankFeedbackImportPayload(jsonString);
  if (!parseResult.ok) {
    return {
      ok: false,
      payload: null,
      eventsCount: 0,
      importableCount: 0,
      blockedCount: parseResult.errors.length,
      duplicateBlockingCount: 0,
      duplicateSkippedCount: 0,
      runLevelCount: 0,
      itemLevelCount: 0,
      events: [],
      globalErrors: parseResult.errors,
    };
  }

  const payload = parseResult.payload;

  const { data: run } = await supabase
    .from("vendor_payment_runs")
    .select("id, tenant_id, status, execution_status")
    .eq("id", payload.run_id)
    .maybeSingle();

  if (!run) {
    return {
      ok: false,
      payload,
      eventsCount: payload.events.length,
      importableCount: 0,
      blockedCount: payload.events.length,
      duplicateBlockingCount: 0,
      duplicateSkippedCount: 0,
      runLevelCount: 0,
      itemLevelCount: 0,
      events: [],
      globalErrors: [
        {
          eventIndex: -1,
          code: VPBI_ERROR_CODES.RUN_NOT_FOUND,
          message: "Run nicht gefunden",
        },
      ],
    };
  }

  const runRow = run as {
    id: string;
    tenant_id: string;
    status: string;
    execution_status: string;
  };

  if (runRow.tenant_id !== tenantId) {
    return {
      ok: false,
      payload,
      eventsCount: payload.events.length,
      importableCount: 0,
      blockedCount: payload.events.length,
      duplicateBlockingCount: 0,
      duplicateSkippedCount: 0,
      runLevelCount: 0,
      itemLevelCount: 0,
      events: [],
      globalErrors: [
        {
          eventIndex: -1,
          code: VPBI_ERROR_CODES.RUN_TENANT_MISMATCH,
          message: "Run gehört nicht zum aktuellen Mandanten",
        },
      ],
    };
  }

  if (!IMPORT_ALLOWED_STATUSES.includes(runRow.status as (typeof IMPORT_ALLOWED_STATUSES)[number])) {
    return {
      ok: false,
      payload,
      eventsCount: payload.events.length,
      importableCount: 0,
      blockedCount: payload.events.length,
      duplicateBlockingCount: 0,
      duplicateSkippedCount: 0,
      runLevelCount: 0,
      itemLevelCount: 0,
      events: [],
      globalErrors: [
        {
          eventIndex: -1,
          code: VPBI_ERROR_CODES.importNotAllowedForRunStatus,
          message: `Import nur für Status validated/exported erlaubt, aktuell: ${runRow.status}`,
        },
      ],
    };
  }

  const runItemIds = new Set<string>();
  const { data: items } = await supabase
    .from("vendor_payment_run_items")
    .select("id")
    .eq("run_id", payload.run_id)
    .eq("tenant_id", tenantId);
  for (const i of items ?? []) {
    runItemIds.add((i as { id: string }).id);
  }

  let exportMatch = true;
  if (payload.export_artifact_id) {
    const { data: exp } = await supabase
      .from("vendor_payment_run_exports")
      .select("id, run_id, tenant_id")
      .eq("id", payload.export_artifact_id)
      .maybeSingle();
    if (
      !exp ||
      (exp as { run_id: string }).run_id !== payload.run_id ||
      (exp as { tenant_id: string }).tenant_id !== tenantId
    ) {
      exportMatch = false;
    }
  }

  const { data: existingEvents } = await supabase
    .from("vendor_payment_run_reconciliation_events")
    .select("run_id, run_item_id, event_type, booking_date, amount, bank_reference, external_reference")
    .eq("tenant_id", tenantId)
    .eq("run_id", payload.run_id);

  const existingKeys = new Set<string>();
  for (const e of existingEvents ?? []) {
    const row = e as {
      run_id: string;
      run_item_id: string | null;
      event_type: string;
      booking_date: string | null;
      amount: number | null;
      bank_reference: string | null;
      external_reference: string | null;
    };
    existingKeys.add(
      duplicateKeyForExisting(
        row.run_id,
        row.run_item_id,
        row.event_type,
        row.booking_date,
        row.amount,
        row.bank_reference,
        row.external_reference
      )
    );
  }

  const previewEvents: BankFeedbackImportPreviewEvent[] = [];
  let importableCount = 0;
  let duplicateBlockingCount = 0;
  let duplicateSkippedCount = 0;
  let runLevelCount = 0;
  let itemLevelCount = 0;

  for (let i = 0; i < payload.events.length; i++) {
    const ev = payload.events[i]!;
    const blockingErrors: ImportEventError[] = [];
    let resolvedRunMatch = true;
    let resolvedItemMatch = true;
    let resolvedExportMatch = exportMatch;
    let dupState: DuplicateState = "none";

    if (isBankFeedbackImportItemEvent(ev.event_type)) {
      itemLevelCount++;
      if (!ev.item_id) {
        blockingErrors.push({
          eventIndex: i,
          code: VPBI_ERROR_CODES.ITEM_REQUIRED_FOR_EVENT_TYPE,
          message: `${ev.event_type} erfordert item_id`,
        });
      } else if (!runItemIds.has(ev.item_id)) {
        blockingErrors.push({
          eventIndex: i,
          code: VPBI_ERROR_CODES.ITEM_NOT_IN_RUN,
          message: "item_id gehört nicht zum Run",
        });
        resolvedItemMatch = false;
      }
    } else {
      runLevelCount++;
    }

    if (!resolvedExportMatch && payload.export_artifact_id) {
      blockingErrors.push({
        eventIndex: i,
        code: VPBI_ERROR_CODES.EXPORT_ARTIFACT_NOT_IN_RUN,
        message: "export_artifact_id gehört nicht zum Run",
      });
    }

    const key = duplicateKeyForImport(payload.run_id, ev, ev.item_id);
    if (existingKeys.has(key)) {
      dupState = "existing_duplicate_blocking";
      duplicateBlockingCount++;
      blockingErrors.push({
        eventIndex: i,
        code: "DUPLICATE",
        message: "Identisches Event bereits vorhanden (blockierend)",
      });
    }

    const importable =
      blockingErrors.length === 0 && resolvedRunMatch && resolvedItemMatch && resolvedExportMatch;
    if (importable) importableCount++;

    previewEvents.push({
      eventIndex: i,
      event: ev,
      resolved_run_match: resolvedRunMatch,
      resolved_item_match: resolvedItemMatch,
      resolved_export_match: resolvedExportMatch,
      duplicate_state: dupState,
      importable,
      blocking_errors: blockingErrors,
    });
  }

  const blockedCount = payload.events.length - importableCount;

  return {
    ok: duplicateBlockingCount === 0 && blockedCount === 0,
    payload,
    eventsCount: payload.events.length,
    importableCount,
    blockedCount,
    duplicateBlockingCount,
    duplicateSkippedCount,
    runLevelCount,
    itemLevelCount,
    events: previewEvents,
    globalErrors: [],
  };
}

/** Import: Nur bei gültigem Preview, persistiert in VPBR. */
export async function importVendorPaymentRunBankFeedback(
  supabase: SupabaseClient,
  tenantId: string,
  jsonString: string,
  createdBy: string | null
): Promise<
  | { ok: true; importedCount: number }
  | { ok: false; error: string }
> {
  const preview = await previewVendorPaymentRunBankFeedbackImport(
    supabase,
    tenantId,
    jsonString
  );

  if (!preview.ok || !preview.payload) {
    const msg =
      preview.globalErrors[0]?.message ??
      (preview.events.some((e) => e.blocking_errors.length > 0)
        ? "Preview enthält blockierende Fehler"
        : "Preview fehlgeschlagen");
    return { ok: false, error: msg };
  }

  if (preview.duplicateBlockingCount > 0) {
    return {
      ok: false,
      error: "Blockierende Dubletten vorhanden – Import abgebrochen",
    };
  }

  const importableEvents = preview.events.filter((e) => e.importable);
  let importedCount = 0;

  for (const pe of importableEvents) {
    const ev = pe.event;
    const vpbrEventType = IMPORT_TO_VPBR_EVENT[ev.event_type];
    const rawPayload: Record<string, unknown> = {
      import_event_type: ev.event_type,
      raw_status: ev.raw_status ?? null,
      outcome_code: ev.outcome_code ?? null,
      source_label: preview.payload?.source_label ?? null,
    };

    const noteParts: string[] = [];
    if (ev.note) noteParts.push(ev.note);
    if (ev.raw_status) noteParts.push(`[raw_status: ${ev.raw_status}]`);
    if (ev.outcome_code) noteParts.push(`[outcome: ${ev.outcome_code}]`);
    const note = noteParts.length > 0 ? noteParts.join(" ") : null;

    const result = await createReconciliationEvent(supabase, tenantId, {
      runId: preview.payload!.run_id,
      runItemId: ev.item_id ?? null,
      exportArtifactId: preview.payload!.export_artifact_id ?? null,
      sourceType: "bank_feedback_import" as ReconciliationSourceType,
      eventType: vpbrEventType,
      externalReference: ev.external_reference,
      bankReference: ev.bank_reference,
      valueDate: ev.value_date,
      bookingDate: ev.booking_date,
      amount: ev.amount,
      currencyCode: ev.currency_code,
      rawPayload,
      note,
      createdBy,
    });

    if (result.ok) {
      importedCount++;
    } else {
      return { ok: false, error: result.error };
    }
  }

  return { ok: true, importedCount };
}
