import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Listet Mandanten für Dropdowns im Simplave-n8n-Node. */
export async function GET(req: Request) {
  const denied = await requireAutomationApiToken(req);
  if (denied) return denied;

  try {
    const supabase = await createServiceRoleClient();
    const { data, error } = await supabase
      .from("tenants")
      .select("id, name")
      .order("name", { ascending: true });
    if (error) {
      return NextResponse.json({ error: "query_failed", message: error.message }, { status: 500 });
    }
    return NextResponse.json({
      tenants: (data ?? []).map((t) => ({ id: t.id as string, name: (t.name as string) ?? "" })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
