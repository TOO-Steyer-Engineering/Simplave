import "server-only";

import { NextResponse } from "next/server";

import type { createClient } from "@/lib/database/server";
import type { OutgoingMailFile } from "@/lib/mail/send";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";

import { isFinanceCoreDocumentKind } from "./finance-core-document-kind";
import { renderFinanceDocumentPdf } from "./finance-document-pdf.server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_DOCUMENTS = 3;

export type FinanceDocumentRef = { kind: string; id: string; fileName?: string };

function safePdfName(name: unknown, fallback: string): string {
  if (typeof name !== "string" || !name.trim()) return fallback;
  const stem = name
    .trim()
    .replace(/\.pdf$/i, "")
    .replace(/[^\p{L}\p{N}._ -]+/gu, "-")
    .slice(0, 80);
  return stem ? `${stem}.pdf` : fallback;
}

/**
 * Beleg-PDFs als Mailanhänge: nur Belege, die der Nutzer mit Finanz-Leserecht sehen darf
 * (RLS greift beim Laden), gerendert auf dem Server. Kein Anhang kommt roh aus dem Request.
 */
export async function financeDocumentMailFiles(
  supabase: Supabase,
  raw: unknown,
): Promise<OutgoingMailFile[] | Response> {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.length > MAX_DOCUMENTS) {
    return NextResponse.json({ error: "invalid financeDocuments" }, { status: 400 });
  }
  const refs = raw as FinanceDocumentRef[];
  if (refs.length === 0) return [];
  // Kundenbelege und die Bestellung an Lieferanten (Einkauf).
  if (
    !refs.every(
      (r) => r && (isFinanceCoreDocumentKind(String(r.kind)) || String(r.kind) === "purchase_order") && UUID_RE.test(String(r.id)),
    )
  ) {
    return NextResponse.json({ error: "invalid financeDocuments" }, { status: 400 });
  }
  const forbidden = await requireAnyPermissionOr403(supabase, ["finance.read", "finance.write", "finance.manage"]);
  if (forbidden) return forbidden;

  const files: OutgoingMailFile[] = [];
  for (const ref of refs) {
    const pdf = await renderFinanceDocumentPdf(ref.kind, ref.id);
    if (!pdf) return NextResponse.json({ error: "document not found" }, { status: 404 });
    files.push({ filename: safePdfName(ref.fileName, pdf.fileName), contentType: "application/pdf", content: pdf.bytes });
  }
  return files;
}
