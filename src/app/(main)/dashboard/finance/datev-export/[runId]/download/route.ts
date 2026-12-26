import { NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { encodeWindows1252 } from "@/lib/finance/datev/encode-cp1252";
import { requireFinanceRead } from "@/lib/permissions/requirePermission";

export async function GET(
  request: Request,
  context: { params: Promise<{ runId: string }> },
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");

  const { runId } = await context.params;
  const url = new URL(request.url);
  const fileType = url.searchParams.get("type") === "CONTROL_REPORT" ? "CONTROL_REPORT" : "DATEV_EXTF";

  const { data, error } = await supabase
    .from("finance_datev_export_files")
    .select("file_name, file_content, file_type")
    .eq("export_run_id", runId)
    .eq("file_type", fileType)
    .maybeSingle();
  if (error || !data) return new NextResponse("Not found", { status: 404 });

  const isExtf = data.file_type === "DATEV_EXTF";
  const body = isExtf
    ? Buffer.from(encodeWindows1252(data.file_content))
    : Buffer.from(data.file_content, "utf8");

  return new NextResponse(body, {
    headers: {
      "Content-Type": isExtf ? "text/csv; charset=windows-1252" : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${data.file_name}"`,
    },
  });
}
