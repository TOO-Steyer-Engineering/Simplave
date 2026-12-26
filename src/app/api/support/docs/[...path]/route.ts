import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { readSupportDocContent } from "@/lib/docs/support-docs-server";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ path: string[] }> };

export async function GET(req: NextRequest, context: RouteContext) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const locale = req.nextUrl.searchParams.get("locale") ?? "de";

  try {
    const { path: segments } = await context.params;
    const relativePath = segments.join("/");
    const doc = readSupportDocContent(relativePath, locale);
    return NextResponse.json(doc);
  } catch {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }
}
