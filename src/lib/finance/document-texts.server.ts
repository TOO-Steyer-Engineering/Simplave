import "server-only";

import type { createClient } from "@/lib/database/server";

import { buildFinanceDocumentMail } from "./document-mail.server";
import { fillFinanceMailTemplate, isFinanceMailKind } from "./document-mail-template";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export const DOCUMENT_TEXT_KINDS = ["offer", "order", "invoice"] as const;
export type DocumentTextKind = (typeof DOCUMENT_TEXT_KINDS)[number];
export type DocumentTextPart = "intro" | "closing";

export type DocumentTextTemplate = {
  id: string;
  docKind: DocumentTextKind;
  part: DocumentTextPart;
  name: string;
  body: string;
  isDefault: boolean;
};

export function isDocumentTextKind(value: unknown): value is DocumentTextKind {
  return typeof value === "string" && (DOCUMENT_TEXT_KINDS as readonly string[]).includes(value);
}

export async function listDocumentTextTemplates(
  supabase: Supabase,
  kind?: DocumentTextKind,
): Promise<DocumentTextTemplate[]> {
  let query = supabase
    .schema("finance")
    .from("document_text_templates")
    .select("id, doc_kind, part, name, body, is_default")
    .order("is_default", { ascending: false })
    .order("name");
  if (kind) query = query.eq("doc_kind", kind);
  const { data } = await query;
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    docKind: row.doc_kind as DocumentTextKind,
    part: row.part as DocumentTextPart,
    name: String(row.name ?? ""),
    body: String(row.body ?? ""),
    isDefault: Boolean(row.is_default),
  }));
}

/**
 * Standardtexte, solange der Mandant für AB und Rechnung keine eigene Vorlage hinterlegt hat,
 * damit diese Belege wie das Angebot mit Anrede, Einleitung und Schluss erscheinen.
 */
const BUILTIN_TEXTS: Partial<Record<string, { intro: string; closing: string }>> = {
  order: {
    intro: "{anrede}\n\nvielen Dank für Ihren Auftrag. Hiermit bestätigen wir Ihnen folgende Leistungen:",
    closing: "Wir freuen uns auf die Zusammenarbeit.",
  },
  invoice: {
    intro: "{anrede}\n\nfür unsere Leistungen erlauben wir uns, Ihnen Folgendes in Rechnung zu stellen:",
    closing: "Bitte überweisen Sie den Betrag bis zum {faellig} auf das unten genannte Konto.\n\nVielen Dank für Ihren Auftrag.",
  },
};

/**
 * Einleitung und Schlusstext eines Belegs für Vorschau und PDF: null = Standardvorlage der
 * Belegart, "" = bewusst leer. Platzhalter wie {anrede} oder {gueltig_bis} werden gefüllt.
 */
export async function resolveDocumentTexts(
  supabase: Supabase,
  kind: string,
  documentId: string,
  userId: string,
  raw: { introText?: string | null; closingText?: string | null },
): Promise<{ introText?: string; closingText?: string }> {
  if (!isDocumentTextKind(kind)) return {};
  let intro = raw.introText ?? null;
  let closing = raw.closingText ?? null;
  if (intro === null || closing === null) {
    const defaults = (await listDocumentTextTemplates(supabase, kind)).filter((t) => t.isDefault);
    const builtin = BUILTIN_TEXTS[kind];
    if (intro === null) intro = defaults.find((t) => t.part === "intro")?.body ?? builtin?.intro ?? "";
    if (closing === null) closing = defaults.find((t) => t.part === "closing")?.body ?? builtin?.closing ?? "";
  }
  if (!intro.trim() && !closing.trim()) return {};
  if ((intro.includes("{") || closing.includes("{")) && isFinanceMailKind(kind)) {
    const mail = await buildFinanceDocumentMail(supabase, kind, documentId, userId).catch(() => null);
    if (mail) {
      intro = fillFinanceMailTemplate(intro, mail.values);
      closing = fillFinanceMailTemplate(closing, mail.values);
    }
  }
  return { introText: intro, closingText: closing };
}
