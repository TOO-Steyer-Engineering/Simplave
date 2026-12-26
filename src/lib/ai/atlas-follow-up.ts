/**
 * Atlas Follow-ups: „Ja“ nach Briefing startet die angebotene Aktion.
 */

import type { DocumentTaskType } from "./document-task-types";
import type { DunningQueueCustomerRow } from "./dunning-queue-briefing";
import { dunningRowsToFinanceActions } from "./atlas-finance-actions";

export type AtlasDialogId =
  | "task_create"
  | "delivery_note_new"
  | "project_create"
  | "crm_lead_create"
  | "crm_opportunity_create"
  | "note_create"
  | "mail_compose"
  | "inventory_article_create"
  | "inventory_movement_create"
  | "crm_pipeline_open"
  | "project_milestone_open"
  | "receipt_scan_open"
  | "document_summarize_open";

export type AtlasFollowUpKind =
  | "dunning_create"
  | "document_create"
  | "document_send"
  | "open_dialog"
  | "navigate";

export type AtlasFollowUpContext = {
  kind: AtlasFollowUpKind;
  label: string;
  customerName?: string;
  customerId?: string;
  dunningLevel?: number;
  documentType?: DocumentTaskType;
  documentId?: string;
  documentNumber?: string;
  dialogId?: AtlasDialogId;
  dialogPrefill?: Record<string, string>;
  path?: string;
  projectName?: string;
  projectId?: string;
};

export type AtlasBriefingAction = {
  id: string;
  label: string;
  followUp: AtlasFollowUpContext;
};

/**
 * True, wenn die Folgeaktion serverseitig durch das KI-Entwurfs-Gate laeuft
 * (tenant_settings.ai_assist_mode). `open_dialog` ist ein reiner UI-Deep-Link
 * und funktioniert auch bei abgeschaltetem Entwurfsmodus.
 */
export function followUpRequiresAiDrafting(kind: AtlasFollowUpKind): boolean {
  return kind !== "open_dialog" && kind !== "navigate";
}

const AFFIRMATION_RE =
  /^(ja|yes|ok|okay|gerne|bitte|mach(\s+das)?|los|tu\s+das|genau|klar|einverstanden|jep|yep|sure)[!.?]*$/i;

const AFFIRMATION_PREFIX_RE = /^(ja|ok|okay)[,.\s]+(bitte|gerne|mach|tu|los)/i;

const REJECTION_RE = /^(nein|no|nope|stop|abbrechen|nicht|lieber\s+nicht|lassen)/i;

export function isAtlasAffirmation(message: string): boolean {
  const t = message.trim();
  if (!t) return false;
  return AFFIRMATION_RE.test(t) || AFFIRMATION_PREFIX_RE.test(t);
}

export function isAtlasRejection(message: string): boolean {
  return REJECTION_RE.test(message.trim());
}

export function dunningRowToFollowUp(row: DunningQueueCustomerRow): AtlasFollowUpContext {
  return {
    kind: "dunning_create",
    label: `Mahnung Stufe ${row.suggestedNextLevel} für ${row.customerName}`,
    customerName: row.customerName,
    customerId: row.customerId,
    dunningLevel: row.suggestedNextLevel,
  };
}

export function dunningRowsToBriefingActions(
  rows: DunningQueueCustomerRow[],
): AtlasBriefingAction[] {
  return dunningRowsToFinanceActions(rows);
}

/** Fallback: Follow-up aus gespeichertem Assistant-Text parsen (ältere Chats). */
export function parseFollowUpFromAssistantText(text: string): AtlasFollowUpContext | null {
  const dunning = text.match(
    /Soll ich für \*\*([^*]+)\*\* eine Mahnung Stufe (\d+)/i,
  );
  if (dunning?.[1] && dunning[2]) {
    const level = Number.parseInt(dunning[2], 10);
    const customerName = dunning[1].trim();
    return {
      kind: "dunning_create",
      label: `Mahnung Stufe ${level} für ${customerName}`,
      customerName,
      dunningLevel: level,
    };
  }

  const priority = text.match(/\*\*Höchste Priorität:\*\* ([^—]+)—/);
  const stufe = text.match(/nächste wäre \*\*Stufe (\d+)\*\*/i);
  if (priority?.[1] && stufe?.[1]) {
    const customerName = priority[1].trim();
    const level = Number.parseInt(stufe[1], 10);
    return {
      kind: "dunning_create",
      label: `Mahnung Stufe ${level} für ${customerName}`,
      customerName,
      dunningLevel: level,
    };
  }

  return null;
}

export function resolvePendingFollowUp(
  stored: AtlasFollowUpContext | null | undefined,
  lastAssistantText: string | undefined,
): AtlasFollowUpContext | null {
  if (stored) return stored;
  if (lastAssistantText) return parseFollowUpFromAssistantText(lastAssistantText);
  return null;
}

export function appendFollowUpPrompt(
  text: string,
  followUp: AtlasFollowUpContext | null,
): string {
  if (!followUp) return text;
  if (/antworten Sie mit \*\*Ja\*\*/i.test(text) || /Schreiben Sie einfach/i.test(text)) {
    return text;
  }
  return `${text}\n\n---\n\n**${followUp.label}** — antworten Sie mit **Ja**, um zu starten.`;
}

export function followUpRejectionMessage(): string {
  return "Alles klar. Was soll ich stattdessen für Sie tun?";
}

export type BriefingListItem = {
  index: number;
  customerName: string;
  dunningLevel?: number;
};

/** Nummer aus „zu 1“, „Nr. 2“, „#3“ usw. */
export function parseNumberedListReference(message: string): number | null {
  const t = message.trim();
  const patterns = [
    /\b(?:zu|für|fuer|nr\.?|nummer|punkt|#)\s*(\d+)\b/i,
    /^(\d+)\s*[\).:]\s*/,
    /\bposition\s*(\d+)\b/i,
  ];
  for (const pattern of patterns) {
    const match = t.match(pattern);
    if (match?.[1]) {
      const n = Number.parseInt(match[1], 10);
      if (n >= 1 && n <= 99) return n;
    }
  }
  return null;
}

/** Nummerierte Einträge aus Mahn-Briefing parsen (Markdown oder Pipe-Format). */
export function parseNumberedBriefingItems(text: string): BriefingListItem[] {
  const items: BriefingListItem[] = [];
  const lines = text.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const header = line.match(/^(\d+)\.\s+\*\*([^*]+)\*\*/);
    const pipe = line.match(/^(\d+)\.\s+([^|]+)\s*\|/);

    const index = header?.[1] ? Number.parseInt(header[1], 10) : pipe?.[1] ? Number.parseInt(pipe[1], 10) : null;
    const customerName = header?.[2]?.trim() ?? pipe?.[2]?.trim();
    if (!index || !customerName) continue;

    let dunningLevel: number | undefined;
    const inlineLevel = line.match(/nächste\s+Stufe:\s*(\d+)/i);
    if (inlineLevel?.[1]) {
      dunningLevel = Number.parseInt(inlineLevel[1], 10);
    }

    for (let j = i; j < lines.length; j++) {
      if (j > i && /^\d+\.\s/.test(lines[j])) break;
      const scanLine = lines[j];
      const nextStep = scanLine.match(/Nächster Schritt:\s*Stufe\s+(\d+)/i);
      if (nextStep?.[1]) {
        dunningLevel = Number.parseInt(nextStep[1], 10);
        break;
      }
      const generic = scanLine.match(/nächste\s+Stufe[:\s]*(\d+)/i);
      if (generic?.[1]) {
        dunningLevel = Number.parseInt(generic[1], 10);
      }
    }

    items.push({ index, customerName, dunningLevel });
  }

  return items;
}

/** „Schreibe Mail zu 1“ nach nummeriertem Briefing. */
export function resolveNumberedFollowUp(
  message: string,
  lastAssistantText?: string,
): AtlasFollowUpContext | null {
  const ref = parseNumberedListReference(message);
  if (!ref || !lastAssistantText) return null;

  const wantsAction =
    /(schreib|mail|mahnung|erstell|verfass|sende|mach|bereit|vorbereit)/i.test(message) ||
    isAtlasAffirmation(message);
  if (!wantsAction) return null;

  const item = parseNumberedBriefingItems(lastAssistantText).find((row) => row.index === ref);
  if (!item) return null;

  const level = item.dunningLevel ?? 1;
  return {
    kind: "dunning_create",
    label: `Mahnung Stufe ${level} für ${item.customerName}`,
    customerName: item.customerName,
    dunningLevel: level,
  };
}

export function followUpToSyntheticMessage(followUp: AtlasFollowUpContext): string | null {
  if (followUp.kind === "dunning_create" && followUp.customerName) {
    const level = followUp.dunningLevel ?? 1;
    return `Mahnung Stufe ${level} für ${followUp.customerName}`;
  }
  if (followUp.kind === "document_create" && followUp.documentType) {
    const verbs: Record<DocumentTaskType, string> = {
      offer: "Erstelle Angebot für",
      invoice: "Erstelle Rechnung für",
      order: "Erstelle Auftrag für",
      credit_note: "Erstelle Gutschrift für",
    };
    if (followUp.customerName) {
      return `${verbs[followUp.documentType]} ${followUp.customerName}`;
    }
    if (followUp.projectName) {
      return `Erstelle ${followUpDocumentTypeLabel(followUp.documentType)} für Projekt ${followUp.projectName}`;
    }
    return `Erstelle ${followUpDocumentTypeLabel(followUp.documentType)}`;
  }
  if (followUp.kind === "document_send" && followUp.documentType && followUp.customerName) {
    const doc = followUp.documentNumber ?? followUpDocumentTypeLabel(followUp.documentType);
    if (followUp.documentType === "invoice") {
      return `Zahlungserinnerung für ${doc} an ${followUp.customerName}`;
    }
    if (followUp.documentType === "offer") {
      return `Angebot ${doc} per Mail an ${followUp.customerName}`;
    }
    return `${followUpDocumentTypeLabel(followUp.documentType)} ${doc} per Mail an ${followUp.customerName}`;
  }
  return null;
}

function followUpDocumentTypeLabel(documentType: DocumentTaskType): string {
  switch (documentType) {
    case "offer":
      return "Angebot";
    case "invoice":
      return "Rechnung";
    case "order":
      return "Auftrag";
    case "credit_note":
      return "Gutschrift";
    default:
      return "Dokument";
  }
}
