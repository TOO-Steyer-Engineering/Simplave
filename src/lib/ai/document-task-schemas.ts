import { hasDunningCue } from "@/lib/ai/dunning-intent";
import type {
  DocumentTaskSlots,
  DocumentTaskType,
  LineItemSlot,
  ResolvedEntities,
} from "./document-task-types";

export type MissingField =
  | "customer"
  | "line_items"
  | "valid_until"
  | "issue_date"
  | "due_date"
  | "reason"
  | "customer_pick"
  | "offer_pick"
  | "invoice_pick"
  | "project_pick";

export type FieldQuestion = {
  field: MissingField;
  questionDe: string;
};

const FIELD_QUESTIONS: Record<MissingField, string> = {
  customer: "Für welchen Kunden soll das Dokument erstellt werden?",
  line_items: "Welche Positionen sollen enthalten sein? (Beschreibung, Menge, Einzelpreis netto, ggf. MwSt.-Satz)",
  valid_until: "Bis wann soll das Angebot gültig sein? (Datum oder z. B. „30 Tage“)",
  issue_date: "Welches Rechnungsdatum soll gesetzt werden?",
  due_date: "Bis wann ist die Rechnung fällig?",
  reason: "Was ist der Grund für die Gutschrift?",
  customer_pick: "Mehrere Kunden gefunden — bitte auswählen:",
  offer_pick: "Mehrere Angebote gefunden — bitte auswählen:",
  invoice_pick: "Mehrere Rechnungen gefunden — bitte auswählen:",
  project_pick: "Mehrere Projekte gefunden — bitte auswählen:",
};

export function getFieldQuestion(field: MissingField): string {
  return FIELD_QUESTIONS[field];
}

function isValidLineItem(item: unknown): item is LineItemSlot {
  if (!item || typeof item !== "object") return false;
  const row = item as LineItemSlot;
  return (
    typeof row.description === "string" &&
    row.description.trim().length > 0 &&
    typeof row.quantity === "number" &&
    row.quantity > 0 &&
    typeof row.unit_price_net === "number" &&
    row.unit_price_net >= 0 &&
    typeof row.tax_rate_bps === "number" &&
    row.tax_rate_bps >= 0
  );
}

export function normalizeLineItems(raw: unknown): LineItemSlot[] {
  if (!Array.isArray(raw)) return [];
  const out: LineItemSlot[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const description = String(row.description ?? row.title ?? "").trim();
    if (!description) continue;
    const quantity = Number(row.quantity ?? 1);
    const unit_price_net = Number(row.unit_price_net ?? row.unit_price ?? row.price ?? 0);
    let tax_rate_bps = Number(row.tax_rate_bps ?? row.tax_rate ?? 1900);
    if (tax_rate_bps > 0 && tax_rate_bps <= 100) {
      tax_rate_bps = Math.round(tax_rate_bps * 100);
    }
    if (!Number.isFinite(quantity) || quantity <= 0) continue;
    if (!Number.isFinite(unit_price_net) || unit_price_net < 0) continue;
    out.push({
      description,
      quantity,
      unit: typeof row.unit === "string" ? row.unit : undefined,
      unit_price_net,
      tax_rate_bps: Number.isFinite(tax_rate_bps) ? tax_rate_bps : 1900,
    });
  }
  return out;
}

export function mergeSlots(
  current: DocumentTaskSlots,
  patch: Partial<DocumentTaskSlots>
): DocumentTaskSlots {
  const next: DocumentTaskSlots = { ...current };
  if (patch.customer_name?.trim()) next.customer_name = patch.customer_name.trim();
  if (patch.line_items?.length) {
    next.line_items = normalizeLineItems(patch.line_items);
  }
  if (patch.valid_until?.trim()) next.valid_until = patch.valid_until.trim();
  if (patch.issue_date?.trim()) next.issue_date = patch.issue_date.trim();
  if (patch.due_date?.trim()) next.due_date = patch.due_date.trim();
  if (patch.currency_code?.trim()) next.currency_code = patch.currency_code.trim();
  if (patch.notes_internal?.trim()) next.notes_internal = patch.notes_internal.trim();
  if (patch.reason?.trim()) next.reason = patch.reason.trim();
  if (patch.offer_number?.trim()) next.offer_number = patch.offer_number.trim();
  if (patch.order_number?.trim()) next.order_number = patch.order_number.trim();
  if (patch.invoice_number?.trim()) next.invoice_number = patch.invoice_number.trim();
  if (patch.project_name?.trim()) next.project_name = patch.project_name.trim();
  return next;
}

export function hasCustomer(_slots: DocumentTaskSlots, resolved: ResolvedEntities): boolean {
  return Boolean(resolved.customer_id);
}

export function computeMissingFields(
  taskType: DocumentTaskType,
  slots: DocumentTaskSlots,
  resolved: ResolvedEntities,
  pendingPick?: MissingField | null
): MissingField[] {
  if (pendingPick) return [pendingPick];

  const missing: MissingField[] = [];

  if (!hasCustomer(slots, resolved)) missing.push("customer");

  if (taskType === "offer" || taskType === "invoice" || taskType === "credit_note") {
    const items = slots.line_items ?? [];
    if (items.length === 0 || !items.every(isValidLineItem)) {
      missing.push("line_items");
    }
  }

  if (taskType === "offer" && !slots.valid_until?.trim()) {
    missing.push("valid_until");
  }

  if (taskType === "invoice") {
    if (!slots.issue_date?.trim()) missing.push("issue_date");
    if (!slots.due_date?.trim()) missing.push("due_date");
  }

  if (taskType === "credit_note" && !slots.reason?.trim()) {
    missing.push("reason");
  }

  return missing;
}

export function computeProgress(
  taskType: DocumentTaskType,
  slots: DocumentTaskSlots,
  resolved: ResolvedEntities
): { filled: number; total: number } {
  const required = computeMissingFields(taskType, slots, resolved, null);
  const allFields: MissingField[] = [];

  if (!hasCustomer({} as DocumentTaskSlots, resolved) || slots.customer_name) allFields.push("customer");
  if (taskType === "offer" || taskType === "invoice" || taskType === "credit_note") {
    allFields.push("line_items");
  }
  if (taskType === "offer") allFields.push("valid_until");
  if (taskType === "invoice") {
    allFields.push("issue_date", "due_date");
  }
  if (taskType === "credit_note") allFields.push("reason");

  const total = allFields.length || 1;
  const filled = total - required.length;
  return { filled: Math.max(0, filled), total };
}

export function parseRelativeDate(input: string, base = new Date()): string | null {
  const trimmed = input.trim().toLowerCase();
  const daysMatch = trimmed.match(/(\d+)\s*(tage?|days?)/);
  if (daysMatch) {
    const days = parseInt(daysMatch[1]!, 10);
    const d = new Date(base);
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const deMatch = trimmed.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (deMatch) {
    const [, dd, mm, yyyy] = deMatch;
    return `${yyyy}-${mm!.padStart(2, "0")}-${dd!.padStart(2, "0")}`;
  }
  if (trimmed === "heute" || trimmed === "today") {
    return base.toISOString().slice(0, 10);
  }
  return null;
}

export function isDocumentStatusQuery(message: string): boolean {
  const text = message.trim();
  if (!text) return false;
  if (/\b(möchte|mochte|will)\s+(wissen|sehen|prüfen|pruefen|checken|erfahren)\b/i.test(text)) {
    return true;
  }
  const hasQueryCue =
    /\b(welche|was|wie\s+viele|offen(?:e|en|er)?|ausstehend(?:e|en|er)?|dringlich(?:e|en|er)?|dringend(?:e|en|er)?|liste|zeig|haben\s+wir|gibt\s+es|steht\s+an|überfällig|ueberfaellig|priorit|status)\b/i.test(
      text,
    );
  const hasImplicitCreateTarget = /\b(für|fuer|an)\s+[A-Za-zÄÖÜäöüß0-9]/i.test(text);
  return hasQueryCue && !hasImplicitCreateTarget;
}

export function detectDocumentIntent(message: string): DocumentTaskType | null {
  const text = message.toLowerCase();
  if (isDocumentStatusQuery(message)) return null;
  // „Rechnung in Verzug, schreib eine Zahlungserinnerung“ ist eine Mahnung, keine neue Rechnung.
  if (hasDunningCue(message)) return null;
  // Mail/Entwurf zu einem Beleg ohne ausdrückliches Anlegen ist kein neuer Beleg.
  if (/(e-?mail|\bmail\b|nachricht|anschreiben)/.test(text) && !/(erstell|anleg|\bneue?[sn]?\b)/.test(text)) {
    return null;
  }

  const hasCreate =
    /(erstell|anleg|schreib|mach|neue?s?|vorbereit|generier|bitte)/.test(text) ||
    /(create|make|draft|prepare)/.test(text);
  const hasDocKeyword = /(angebot|auftrag|rechnung|gutschrift|quote|invoice|order|credit)/.test(
    text,
  );
  const hasImplicitCreate =
    hasDocKeyword && /\b(für|fuer|an)\s+[a-zäöüß0-9]/i.test(message);

  if (!hasCreate && !hasImplicitCreate) return null;
  if (/(gutschrift|credit.?note|storno)/.test(text)) return "credit_note";
  if (/(rechnung|invoice)/.test(text)) return "invoice";
  if (/(auftrag|order|bestellung)/.test(text)) return "order";
  if (/(angebot|offerte|quote|kostenvoranschlag)/.test(text)) return "offer";
  return null;
}

export function isCancelIntent(message: string): boolean {
  return /^(abbrechen|stop|cancel|beenden|verwerfen)\.?$/i.test(message.trim());
}

export function isConfirmIntent(message: string): boolean {
  return /^(ja|yes|ok|bestätigen|bestaetigen|erstellen|anlegen|passt|korrekt)\.?$/i.test(message.trim());
}
