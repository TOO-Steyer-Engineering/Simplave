import { NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { isFinanceMailKind } from "@/lib/finance/document-mail-template";
import { buildFinanceDocumentMail } from "@/lib/finance/document-mail.server";
import { buildFinanceDocumentEml } from "@/lib/finance/document-mail-eml.server";
import { renderFinanceDocumentPdf } from "@/lib/finance/finance-document-pdf.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Belegmail als .eml fürs eigene Mailprogramm: `?kind=offer&id=…`. */
export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return new NextResponse("Unauthorized", { status: 401 });
  const forbidden = await requireAnyPermissionOr403(supabase, ["finance.read", "finance.write", "finance.manage"]);
  if (forbidden) return forbidden;

  const url = new URL(req.url);
  const kind = url.searchParams.get("kind") ?? "";
  const id = url.searchParams.get("id") ?? "";
  if (!isFinanceMailKind(kind)) return new NextResponse("Bad request", { status: 400 });
  try {
    const mail = await buildFinanceDocumentMail(supabase, kind, id, auth.user.id);
    if (!mail) return new NextResponse("Not found", { status: 404 });
    // Zahlungserinnerung: Rechnung als Anhang, abwählbar mit attach=0.
    const withPdf = !(kind === "reminder" && url.searchParams.get("attach") === "0");
    const pdf = withPdf ? await renderFinanceDocumentPdf(kind === "reminder" ? "invoice" : kind, id) : null;
    if (withPdf && !pdf) return new NextResponse("Not found", { status: 404 });
    const eml = await buildFinanceDocumentEml(mail, pdf?.bytes ?? null);
    const fileName = mail.fileName.replace(/\.pdf$/i, ".eml");
    const ascii = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");
    return new NextResponse(new Uint8Array(eml), {
      status: 200,
      headers: {
        "Content-Type": "message/rfc822",
        "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[finance-eml] fehlgeschlagen:", error instanceof Error ? error.message : error);
    return new NextResponse("Failed", { status: 500 });
  }
}
