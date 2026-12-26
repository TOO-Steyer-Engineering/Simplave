"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/database/server";
import {
  isDocumentTextKind,
  listDocumentTextTemplates,
  type DocumentTextKind,
  type DocumentTextPart,
  type DocumentTextTemplate,
} from "@/lib/finance/document-texts.server";
import {
  invoiceLinesAreEditable,
  offerLinesAreEditable,
  orderLinesAreEditable,
} from "@/lib/finance/finance-line-item-totals";
import { requireFinanceRead, requireFinanceWrite } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";

type Result = { ok: true } | { ok: false; error: string };

const HEADER: Record<DocumentTextKind, string> = { offer: "offers", order: "orders", invoice: "invoices" };
const PATH: Record<DocumentTextKind, (id: string) => string> = {
  offer: (id) => `/dashboard/finance/finance-core-offers/${id}`,
  order: (id) => `/dashboard/finance/finance-core-orders/${id}`,
  invoice: () => "/dashboard/finance/invoices",
};

function isPart(value: unknown): value is DocumentTextPart {
  return value === "intro" || value === "closing";
}

/** Einleitung oder Schlusstext eines Belegs; null = Standardvorlage verwenden. */
export async function updateDocumentText(
  kind: string,
  documentId: string,
  part: string,
  text: string | null,
): Promise<Result> {
  if (!isDocumentTextKind(kind) || !isPart(part)) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  await requireFinanceWrite(supabase);
  const { data: doc } = await supabase.schema("finance").from(HEADER[kind]).select("status").eq("id", documentId).maybeSingle();
  if (!doc) return { ok: false, error: "not_found" };
  const status = String((doc as { status: string }).status);
  const editable =
    kind === "offer" ? offerLinesAreEditable(status) : kind === "order" ? orderLinesAreEditable(status) : invoiceLinesAreEditable(status);
  if (!editable) return { ok: false, error: "not_editable" };
  const column = part === "intro" ? "intro_text" : "closing_text";
  const value = text === null ? null : text.slice(0, 8000);
  const { error } = await supabase.schema("finance").from(HEADER[kind]).update({ [column]: value }).eq("id", documentId);
  if (error) return { ok: false, error: error.message };
  revalidatePath(PATH[kind](documentId));
  return { ok: true };
}

export async function listDocumentTextTemplatesAction(kind?: string): Promise<DocumentTextTemplate[]> {
  const supabase = await createClient();
  await requireFinanceRead(supabase);
  return listDocumentTextTemplates(supabase, isDocumentTextKind(kind) ? kind : undefined);
}

export async function saveDocumentTextTemplate(input: {
  id?: string;
  docKind: string;
  part: string;
  name: string;
  body: string;
  isDefault: boolean;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!isDocumentTextKind(input.docKind) || !isPart(input.part)) return { ok: false, error: "invalid" };
  const name = input.name.trim().slice(0, 120);
  if (!name) return { ok: false, error: "name_required" };
  const supabase = await createClient();
  await requireFinanceWrite(supabase);
  if (input.isDefault) {
    let clear = supabase
      .schema("finance")
      .from("document_text_templates")
      .update({ is_default: false })
      .eq("doc_kind", input.docKind)
      .eq("part", input.part)
      .eq("is_default", true);
    if (input.id) clear = clear.neq("id", input.id);
    await clear;
  }
  const row = {
    doc_kind: input.docKind,
    part: input.part,
    name,
    body: input.body.slice(0, 8000),
    is_default: input.isDefault,
    updated_at: new Date().toISOString(),
  };
  const result = input.id
    ? await supabase.schema("finance").from("document_text_templates").update(row).eq("id", input.id).select("id").single()
    : await supabase.schema("finance").from("document_text_templates").insert(row).select("id").single();
  if (result.error || !result.data) return { ok: false, error: result.error?.message ?? "save_failed" };
  revalidatePath(Routes.settings.modules.finance.documentTexts);
  return { ok: true, id: String((result.data as { id: string }).id) };
}

export async function deleteDocumentTextTemplate(id: string): Promise<Result> {
  const supabase = await createClient();
  await requireFinanceWrite(supabase);
  const { error } = await supabase.schema("finance").from("document_text_templates").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath(Routes.settings.modules.finance.documentTexts);
  return { ok: true };
}
