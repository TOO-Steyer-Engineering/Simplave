/**
 * VPBI-01: Import typmodell für internen Bank-Feedback-JSON-Import.
 * Kein echter Bank-Import, strikt typisiert, positionsgenaue Fehlerausgabe.
 */

/** Erlaubte event_type-Werte laut Format-Contract. */
export const BANK_FEEDBACK_IMPORT_EVENT_TYPES = [
  "submission_confirmed",
  "item_executed",
  "item_failed",
  "item_returned",
  "run_partially_executed",
  "run_executed",
  "run_failed",
  "run_reversed",
] as const;
export type BankFeedbackImportEventType =
  (typeof BANK_FEEDBACK_IMPORT_EVENT_TYPES)[number];

/** Erlaubte source_type-Werte. */
export const BANK_FEEDBACK_IMPORT_SOURCE_TYPES = ["bank_feedback_import"] as const;
export type BankFeedbackImportSourceType =
  (typeof BANK_FEEDBACK_IMPORT_SOURCE_TYPES)[number];

/** Item-Level: benötigen item_id. */
export const BANK_FEEDBACK_IMPORT_ITEM_EVENT_TYPES = [
  "item_executed",
  "item_failed",
  "item_returned",
] as const;

/** Run-Level: item_id optional/null. */
export const BANK_FEEDBACK_IMPORT_RUN_EVENT_TYPES = [
  "submission_confirmed",
  "run_partially_executed",
  "run_executed",
  "run_failed",
  "run_reversed",
] as const;

export function isBankFeedbackImportItemEvent(
  e: BankFeedbackImportEventType
): e is (typeof BANK_FEEDBACK_IMPORT_ITEM_EVENT_TYPES)[number] {
  return (BANK_FEEDBACK_IMPORT_ITEM_EVENT_TYPES as readonly string[]).includes(e);
}

export function isBankFeedbackImportRunEvent(
  e: BankFeedbackImportEventType
): e is (typeof BANK_FEEDBACK_IMPORT_RUN_EVENT_TYPES)[number] {
  return (BANK_FEEDBACK_IMPORT_RUN_EVENT_TYPES as readonly string[]).includes(e);
}

/** Einzel-Event aus dem Import-Payload. */
export type VendorPaymentRunBankFeedbackImportEvent = {
  item_id: string | null;
  event_type: BankFeedbackImportEventType;
  source_type: BankFeedbackImportSourceType;
  amount: number | null;
  currency_code: string | null;
  booking_date: string | null;
  value_date: string | null;
  bank_reference: string | null;
  external_reference: string | null;
  note: string | null;
  raw_status: string | null;
  outcome_code: string | null;
};

/** Vollständiger Import-Payload. */
export type VendorPaymentRunBankFeedbackImportPayload = {
  run_id: string;
  export_artifact_id: string | null;
  source_label: string | null;
  events: VendorPaymentRunBankFeedbackImportEvent[];
};

/** Duplikat-Status pro Event. */
export type DuplicateState =
  | "none"
  | "existing_duplicate_blocking"
  | "existing_duplicate_skipped";

/** Fehlercode pro Event (Index-basiert). */
export type ImportEventError = {
  eventIndex: number;
  code: string;
  message: string;
};

/** Einzelnes Preview-Event mit Resolved-Infos. */
export type BankFeedbackImportPreviewEvent = {
  eventIndex: number;
  event: VendorPaymentRunBankFeedbackImportEvent;
  resolved_run_match: boolean;
  resolved_item_match: boolean;
  resolved_export_match: boolean;
  duplicate_state: DuplicateState;
  importable: boolean;
  blocking_errors: ImportEventError[];
};

/** Vollständiges Preview-Ergebnis. */
export type VendorPaymentRunBankFeedbackImportPreview = {
  ok: boolean;
  payload: VendorPaymentRunBankFeedbackImportPayload | null;
  eventsCount: number;
  importableCount: number;
  blockedCount: number;
  duplicateBlockingCount: number;
  duplicateSkippedCount: number;
  runLevelCount: number;
  itemLevelCount: number;
  events: BankFeedbackImportPreviewEvent[];
  globalErrors: ImportEventError[];
};

/** Dedizierte Error-Codes (VPBI-01). */
export const VPBI_ERROR_CODES = {
  INVALID_JSON: "INVALID_JSON",
  INVALID_RUN_ID: "INVALID_RUN_ID",
  EVENTS_EMPTY: "EVENTS_EMPTY",
  INVALID_EVENT_TYPE: "INVALID_EVENT_TYPE",
  INVALID_SOURCE_TYPE: "INVALID_SOURCE_TYPE",
  INVALID_ITEM_ID: "INVALID_ITEM_ID",
  INVALID_DATE: "INVALID_DATE",
  INVALID_CURRENCY_CODE: "INVALID_CURRENCY_CODE",
  INVALID_AMOUNT: "INVALID_AMOUNT",
  RUN_NOT_FOUND: "RUN_NOT_FOUND",
  RUN_TENANT_MISMATCH: "RUN_TENANT_MISMATCH",
  ITEM_NOT_IN_RUN: "ITEM_NOT_IN_RUN",
  EXPORT_ARTIFACT_NOT_IN_RUN: "EXPORT_ARTIFACT_NOT_IN_RUN",
  ITEM_REQUIRED_FOR_EVENT_TYPE: "ITEM_REQUIRED_FOR_EVENT_TYPE",
  importNotAllowedForRunStatus: "importNotAllowedForRunStatus",
} as const;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const ISO_CURRENCY_REGEX = /^[A-Z]{3}$/;

function isValidUuid(s: string | null | undefined): boolean {
  return typeof s === "string" && UUID_REGEX.test(s.trim());
}

function isValidDate(s: string | null | undefined): boolean {
  if (typeof s !== "string" || !s.trim()) return true;
  if (!DATE_REGEX.test(s.trim())) return false;
  const d = new Date(s.trim());
  return !isNaN(d.getTime());
}

function isValidCurrency(s: string | null | undefined): boolean {
  if (typeof s !== "string" || !s.trim()) return true;
  return ISO_CURRENCY_REGEX.test(s.trim());
}

function isValidAmount(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === "number") return !isNaN(v) && isFinite(v);
  return false;
}

/** Validiert und parst den Import-Payload. Keine stillschweigende Normalisierung. */
export function parseVendorPaymentRunBankFeedbackImportPayload(
  jsonString: string
): {
  ok: true;
  payload: VendorPaymentRunBankFeedbackImportPayload;
} | {
  ok: false;
  errors: ImportEventError[];
} {
  const globalErrors: ImportEventError[] = [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    globalErrors.push({
      eventIndex: -1,
      code: VPBI_ERROR_CODES.INVALID_JSON,
      message: "Ungültiges JSON",
    });
    return { ok: false, errors: globalErrors };
  }

  if (parsed === null || typeof parsed !== "object") {
    globalErrors.push({
      eventIndex: -1,
      code: VPBI_ERROR_CODES.INVALID_JSON,
      message: "Payload muss ein Objekt sein",
    });
    return { ok: false, errors: globalErrors };
  }

  const obj = parsed as Record<string, unknown>;
  const runId = obj.run_id;
  if (typeof runId !== "string" || !runId.trim()) {
    globalErrors.push({
      eventIndex: -1,
      code: VPBI_ERROR_CODES.INVALID_RUN_ID,
      message: "run_id ist Pflichtfeld",
    });
  } else if (!isValidUuid(runId)) {
    globalErrors.push({
      eventIndex: -1,
      code: VPBI_ERROR_CODES.INVALID_RUN_ID,
      message: "run_id muss gültiges UUID-Format haben",
    });
  }

  const eventsArr = obj.events;
  if (!Array.isArray(eventsArr)) {
    globalErrors.push({
      eventIndex: -1,
      code: VPBI_ERROR_CODES.EVENTS_EMPTY,
      message: "events muss ein Array sein",
    });
  } else if (eventsArr.length === 0) {
    globalErrors.push({
      eventIndex: -1,
      code: VPBI_ERROR_CODES.EVENTS_EMPTY,
      message: "events darf nicht leer sein",
    });
  }

  if (globalErrors.length > 0) {
    return { ok: false, errors: globalErrors };
  }

  const payload: VendorPaymentRunBankFeedbackImportPayload = {
    run_id: (obj.run_id as string).trim(),
    export_artifact_id:
      obj.export_artifact_id != null && typeof obj.export_artifact_id === "string"
        ? obj.export_artifact_id.trim() || null
        : null,
    source_label:
      obj.source_label != null && typeof obj.source_label === "string"
        ? obj.source_label.trim() || null
        : null,
    events: [],
  };

  const allErrors: ImportEventError[] = [...globalErrors];

  const eventsList: unknown[] = Array.isArray(eventsArr) ? eventsArr : [];
  for (let i = 0; i < eventsList.length; i++) {
    const ev = eventsList[i];
    const evErrors: ImportEventError[] = [];

    if (ev === null || typeof ev !== "object") {
      evErrors.push({
        eventIndex: i,
        code: VPBI_ERROR_CODES.INVALID_JSON,
        message: "Event muss ein Objekt sein",
      });
      allErrors.push(...evErrors);
      continue;
    }

    const evObj = ev as Record<string, unknown>;
    const eventType = evObj.event_type;
    const sourceType = evObj.source_type;

    if (
      typeof eventType !== "string" ||
      !(BANK_FEEDBACK_IMPORT_EVENT_TYPES as readonly string[]).includes(
        eventType.trim()
      )
    ) {
      evErrors.push({
        eventIndex: i,
        code: VPBI_ERROR_CODES.INVALID_EVENT_TYPE,
        message: `event_type muss einer von ${BANK_FEEDBACK_IMPORT_EVENT_TYPES.join(", ")} sein`,
      });
    }

    if (
      typeof sourceType !== "string" ||
      !(BANK_FEEDBACK_IMPORT_SOURCE_TYPES as readonly string[]).includes(
        sourceType?.trim()
      )
    ) {
      evErrors.push({
        eventIndex: i,
        code: VPBI_ERROR_CODES.INVALID_SOURCE_TYPE,
        message: `source_type muss bank_feedback_import sein`,
      });
    }

    const itemId = evObj.item_id;
    if (itemId != null && itemId !== "") {
      if (typeof itemId !== "string" || !isValidUuid(itemId)) {
        evErrors.push({
          eventIndex: i,
          code: VPBI_ERROR_CODES.INVALID_ITEM_ID,
          message: "item_id muss gültiges UUID-Format haben oder null/leer sein",
        });
      }
    }

    const bookingDate = evObj.booking_date;
    if (bookingDate != null && bookingDate !== "") {
      if (!isValidDate(bookingDate as string)) {
        evErrors.push({
          eventIndex: i,
          code: VPBI_ERROR_CODES.INVALID_DATE,
          message: "booking_date muss YYYY-MM-DD sein",
        });
      }
    }

    const valueDate = evObj.value_date;
    if (valueDate != null && valueDate !== "") {
      if (!isValidDate(valueDate as string)) {
        evErrors.push({
          eventIndex: i,
          code: VPBI_ERROR_CODES.INVALID_DATE,
          message: "value_date muss YYYY-MM-DD sein",
        });
      }
    }

    const currencyCode = evObj.currency_code;
    if (currencyCode != null && currencyCode !== "") {
      if (!isValidCurrency(currencyCode as string)) {
        evErrors.push({
          eventIndex: i,
          code: VPBI_ERROR_CODES.INVALID_CURRENCY_CODE,
          message: "currency_code muss ISO 4217 (3 Zeichen) sein",
        });
      }
    }

    const amount = evObj.amount;
    if (!isValidAmount(amount)) {
      evErrors.push({
        eventIndex: i,
        code: VPBI_ERROR_CODES.INVALID_AMOUNT,
        message: "amount muss numerisch sein",
      });
    }

    if (evErrors.length > 0) {
      allErrors.push(...evErrors);
      continue;
    }

    payload.events.push({
      item_id:
        itemId != null && typeof itemId === "string" && itemId.trim()
          ? itemId.trim()
          : null,
      event_type: (typeof eventType === "string"
        ? eventType.trim()
        : "") as BankFeedbackImportEventType,
      source_type: "bank_feedback_import",
      amount:
        amount != null && typeof amount === "number" ? amount : null,
      currency_code:
        currencyCode != null && typeof currencyCode === "string" && currencyCode.trim()
          ? currencyCode.trim()
          : null,
      booking_date:
        bookingDate != null && typeof bookingDate === "string" && bookingDate.trim()
          ? bookingDate.trim()
          : null,
      value_date:
        valueDate != null && typeof valueDate === "string" && valueDate.trim()
          ? valueDate.trim()
          : null,
      bank_reference:
        evObj.bank_reference != null && typeof evObj.bank_reference === "string"
          ? evObj.bank_reference.trim() || null
          : null,
      external_reference:
        evObj.external_reference != null &&
        typeof evObj.external_reference === "string"
          ? evObj.external_reference.trim() || null
          : null,
      note:
        evObj.note != null && typeof evObj.note === "string"
          ? evObj.note.trim() || null
          : null,
      raw_status:
        evObj.raw_status != null && typeof evObj.raw_status === "string"
          ? evObj.raw_status.trim() || null
          : null,
      outcome_code:
        evObj.outcome_code != null && typeof evObj.outcome_code === "string"
          ? evObj.outcome_code.trim() || null
          : null,
    });
  }

  if (allErrors.length > 0) {
    return { ok: false, errors: allErrors };
  }

  return { ok: true, payload };
}
