import type { AtlasBriefingAction, AtlasDialogId } from "@/lib/ai/atlas-follow-up";

export type AtlasDialogCreateHit = {
  dialogId: AtlasDialogId;
  label: string;
};

const HOW_TO_RE = /^(wie|how)\b/i;

const PATTERNS: { dialogId: AtlasDialogId; label: string; re: RegExp }[] = [
  {
    dialogId: "crm_lead_create",
    label: "Lead anlegen",
    re: /\blead\b.*\b(anlegen|erstellen|erfassen)\b|\b(anlegen|erstellen|erfassen)\b.*\blead\b|\bneue[ns]?\s+lead\b|\bcreate\s+lead\b/i,
  },
  {
    dialogId: "task_create",
    label: "Aufgabe anlegen",
    re: /\baufgabe\b.*\b(anlegen|erstellen)\b|\b(anlegen|erstellen)\b.*\baufgabe\b|\bneue\s+aufgabe\b|\bcreate\s+task\b/i,
  },
  {
    dialogId: "note_create",
    label: "Notiz anlegen",
    re: /\bnotiz\b.*\b(anlegen|erstellen)\b|\b(anlegen|erstellen)\b.*\bnotiz\b|\bneue\s+notiz\b|\bcreate\s+note\b/i,
  },
  {
    dialogId: "project_create",
    label: "Projekt anlegen",
    re: /\bprojekt\b.*\b(anlegen|erstellen)\b|\b(anlegen|erstellen)\b.*\bprojekt\b|\bneue[s]?\s+projekt\b|\bcreate\s+project\b/i,
  },
  {
    dialogId: "inventory_article_create",
    label: "Artikel anlegen",
    re: /\bartikel\b.*\b(anlegen|erstellen)\b|\b(anlegen|erstellen)\b.*\bartikel\b|\bneue[ns]?\s+artikel\b|\bcreate\s+article\b/i,
  },
  {
    dialogId: "mail_compose",
    label: "E-Mail schreiben",
    re: /\b(e-?mail|mail|nachricht)\b.*\b(schreiben|verfassen)\b|\b(schreiben|verfassen)\b.*\b(e-?mail|mail|nachricht)\b|\bcompose\s+(e-?mail|mail)\b/i,
  },
  {
    dialogId: "receipt_scan_open",
    label: "Beleg scannen",
    re: /\bbeleg\b.*\b(scannen|scan)\b|\b(scannen|scan)\b.*\bbeleg\b|\bbelegscan\s+(anlegen|öffnen|oeffnen)\b/i,
  },
  {
    dialogId: "document_summarize_open",
    label: "Dokument zusammenfassen",
    re: /\b(pdf|dokument|vertrag|rechnung)\b.*\b(zusammenfass\w*|versteh\w*|lesen|auswert\w*)\b|\b(zusammenfass\w*|versteh\w*|lesen|auswert\w*)\b.*\b(pdf|dokument|vertrag)\b|\bdokument\s+zusammenfassen\b/i,
  },
];

export function detectAtlasDialogCreate(message: string): AtlasDialogCreateHit | null {
  const text = message.trim();
  if (!text || HOW_TO_RE.test(text)) return null;
  for (const row of PATTERNS) {
    if (row.re.test(text)) return { dialogId: row.dialogId, label: row.label };
  }
  return null;
}

export function atlasDialogCreateToAction(hit: AtlasDialogCreateHit): AtlasBriefingAction {
  return {
    id: `dialog:${hit.dialogId}`,
    label: hit.label,
    followUp: { kind: "open_dialog", label: hit.label, dialogId: hit.dialogId },
  };
}
