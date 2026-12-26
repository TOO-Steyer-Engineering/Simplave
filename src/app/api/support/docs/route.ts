import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import { buildSupportDocTree } from "@/lib/docs/support-docs-server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const locale = req.nextUrl.searchParams.get("locale") ?? "de";

  try {
    const tree = buildSupportDocTree(locale);
    return NextResponse.json(tree);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load docs";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
