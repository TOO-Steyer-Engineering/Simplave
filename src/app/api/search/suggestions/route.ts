import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/database/server";
import { parseGlobalSearchKindsParam } from "@/lib/search/global-search-kinds";
import { parseGlobalSearchProjectIdParam } from "@/lib/search/project-search-scope";
import { listGlobalSearchSuggestions } from "@/lib/search/global-search.server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ ok: false, groups: [] }, { status: 401 });
    }

    const kinds = parseGlobalSearchKindsParam(request.nextUrl.searchParams.get("kinds"));
    const projectId = parseGlobalSearchProjectIdParam(request.nextUrl.searchParams.get("projectId"));
    const result = await listGlobalSearchSuggestions(supabase, kinds, projectId);
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, groups: [], allowedKinds: result.allowedKinds },
        { status: 502 },
      );
    }
    return NextResponse.json({
      ok: true,
      groups: result.groups,
      allowedKinds: result.allowedKinds,
    });
  } catch {
    return NextResponse.json({ ok: false, groups: [] }, { status: 500 });
  }
}
