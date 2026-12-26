import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/database/server";
import { renderSiteReport } from "@/lib/site-field/site-report-render.server";

export const dynamic = "force-dynamic";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Tagesbericht als PDF. Ohne festgeschriebene Fassung eine Vorschau („Entwurf“),
 * sonst das versendete PDF; mit ?signed=1 die unterschriebene Rückläufer-Fassung.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await ctx.params;
  const date = req.nextUrl.searchParams.get("date") ?? "";
  const signed = req.nextUrl.searchParams.get("signed") === "1";
  if (!DATE_RE.test(date)) return new NextResponse("Bad request", { status: 400 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { data: allowed } = await supabase.rpc("can_access_project_capability", {
    p_project_id: projectId,
    p_capability: "sitelog.read",
  });
  if (allowed !== true) return new NextResponse("Forbidden", { status: 403 });

  const { data: report } = await supabase
    .from("project_site_reports")
    .select("report_no, pdf_path, signed_path")
    .eq("project_id", projectId)
    .eq("log_date", date)
    .maybeSingle();

  const stored = signed ? (report?.signed_path as string | null) : (report?.pdf_path as string | null);
  if (stored) {
    const { data: file } = await supabase.storage.from("project-site-log").download(stored);
    if (!file) return new NextResponse("Not found", { status: 404 });
    const name = stored.split("/").pop() ?? "bericht.pdf";
    return new NextResponse(Buffer.from(await file.arrayBuffer()), {
      headers: {
        "Content-Type": file.type || "application/pdf",
        "Content-Disposition": `inline; filename="${name}"`,
        "Cache-Control": "private, no-store",
      },
    });
  }
  if (signed) return new NextResponse("Not found", { status: 404 });

  const { data: profile } = await supabase.from("profiles").select("display_name, email").eq("id", user.id).maybeSingle();
  const rendered = await renderSiteReport(supabase, projectId, date, {
    reportNo: null,
    draft: true,
    siteLead: (profile?.display_name as string | null) || (profile?.email as string | null) || null,
  });
  if (!rendered) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(Buffer.from(rendered.bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${rendered.fileName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
