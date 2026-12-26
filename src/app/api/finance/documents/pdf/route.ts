import { NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { requireAnyPermissionOr403 } from "@/lib/permissions/requirePermission";
import { renderFinanceDocumentPdf } from "@/lib/finance/finance-document-pdf.server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Beleg als PDF: `?kind=offer&id=…`, mit `&download=1` als Datei statt zum Ansehen. */
export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return new NextResponse("Unauthorized", { status: 401 });
  const forbidden = await requireAnyPermissionOr403(supabase, ["finance.read", "finance.write", "finance.manage"]);
  if (forbidden) return forbidden;

  const url = new URL(req.url);
  const kind = url.searchParams.get("kind") ?? "";
  const id = url.searchParams.get("id") ?? "";
  let pdf;
  try {
    pdf = await renderFinanceDocumentPdf(kind, id);
  } catch (error) {
    console.error("[finance-pdf] Rendern fehlgeschlagen:", error instanceof Error ? error.message : error);
    return new NextResponse("PDF failed", { status: 500 });
  }
  if (!pdf) return new NextResponse("Not found", { status: 404 });
  const disposition = url.searchParams.get("download") === "1" ? "attachment" : "inline";
  const ascii = pdf.fileName.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");
  return new NextResponse(Buffer.from(pdf.bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(pdf.fileName)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
