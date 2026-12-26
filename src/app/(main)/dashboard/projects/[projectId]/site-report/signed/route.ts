import { after, NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/database/server";
import { copyIntoProjectFolder } from "@/lib/files/project-files-folder.server";

export const dynamic = "force-dynamic";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// Wie der Speicher „project-site-log“: 20 MB, PDF oder Bild (kein HEIC).
const MAX_SIZE = 20 * 1024 * 1024;
const ALLOWED = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

/** Unterschriebene, eingescannte Fassung zum versendeten Bericht hochladen. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await ctx.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data: allowed } = await supabase.rpc("can_access_project_capability", {
    p_project_id: projectId,
    p_capability: "sitelog.write",
  });
  if (allowed !== true) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const form = await req.formData();
  const date = String(form.get("date") ?? "");
  const file = form.get("file");
  if (!DATE_RE.test(date) || !(file instanceof File)) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  if (file.size > MAX_SIZE) return NextResponse.json({ error: "siteReport.errors.fileTooLarge" }, { status: 400 });
  if (!ALLOWED.includes(file.type)) return NextResponse.json({ error: "siteReport.errors.fileType" }, { status: 400 });

  const { data: report } = await supabase
    .from("project_site_reports")
    .select("id, tenant_id, report_no, sent_at, signed_path")
    .eq("project_id", projectId)
    .eq("log_date", date)
    .maybeSingle();
  if (!report?.sent_at) return NextResponse.json({ error: "siteReport.errors.notSent" }, { status: 400 });

  const ext = file.type === "application/pdf" ? "pdf" : (file.name.split(".").pop() ?? "jpg").toLowerCase().slice(0, 5);
  const path = `${report.tenant_id}/${projectId}/reports/${date}_Nr-${report.report_no}_unterschrieben_${Date.now()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const { error: uploadError } = await supabase.storage
    .from("project-site-log")
    .upload(path, buffer, { contentType: file.type, upsert: false });
  if (uploadError) return NextResponse.json({ error: "siteReport.errors.failed" }, { status: 500 });

  const { error } = await supabase
    .from("project_site_reports")
    .update({ signed_path: path, signed_at: new Date().toISOString(), signed_by: user.id, status: "signed" })
    .eq("id", report.id);
  if (error) {
    await supabase.storage.from("project-site-log").remove([path]);
    return NextResponse.json({ error: "siteReport.errors.failed" }, { status: 500 });
  }
  if (report.signed_path) await supabase.storage.from("project-site-log").remove([String(report.signed_path)]);

  const { data: project } = await supabase.from("projects").select("name").eq("id", projectId).maybeSingle();
  const projectName = typeof project?.name === "string" ? project.name : "";
  if (projectName) {
    after(() =>
      copyIntoProjectFolder({
        projectName,
        folder: "Protokolle/Tagesberichte",
        fileName: `${date}_Bautagesbericht_Nr-${report.report_no}_unterschrieben.${ext}`,
        body: new Uint8Array(buffer),
        contentType: file.type,
      }),
    );
  }
  return NextResponse.json({ ok: true });
}
