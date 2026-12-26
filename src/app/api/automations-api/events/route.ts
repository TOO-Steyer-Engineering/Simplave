import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Event-Outbox für den Simplave-Trigger-Node (Node-RED). Der Node pollt mit
 * seinem letzten Cursor (`sinceId`); DB-Trigger schreiben die Events
 * (orderCreated, invoicePaid, stockLow, crmLeadCreated, ticketClosed, …) in
 * automation.events. Retry-Einspeisungen landen ebenfalls hier.
 */
export async function GET(req: Request) {
  const denied = await requireAutomationApiToken(req);
  if (denied) return denied;

  const url = new URL(req.url);
  const sinceIdRaw = url.searchParams.get("sinceId");
  const sinceId = sinceIdRaw ? Number.parseInt(sinceIdRaw, 10) : 0;
  const tenantId = url.searchParams.get("tenantId");
  const typesRaw = url.searchParams.get("types") ?? "";
  const types = typesRaw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  const limitRaw = url.searchParams.get("limit");
  const limit = Math.min(Math.max(limitRaw ? Number.parseInt(limitRaw, 10) : 50, 1), 200);

  try {
    const supabase = await createServiceRoleClient();

    // Baseline für frisch gestartete Trigger: nur den aktuellsten Cursor
    // liefern, ohne den Event-Rückstand auszuspielen.
    if (url.searchParams.get("tail")) {
      const { data: last, error: tailError } = await supabase
        .schema("automation")
        .from("events")
        .select("id")
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (tailError) {
        return NextResponse.json(
          { error: "query_failed", message: tailError.message },
          { status: 500 },
        );
      }
      return NextResponse.json({ events: [], lastId: last?.id ?? 0 });
    }

    let query = supabase
      .schema("automation")
      .from("events")
      .select("id, tenant_id, event_type, entity_id, payload, retry_of_run_id, created_at")
      .order("id", { ascending: true })
      .limit(limit);
    if (Number.isFinite(sinceId) && sinceId > 0) query = query.gt("id", sinceId);
    if (types.length > 0) query = query.in("event_type", types);
    if (tenantId) query = query.eq("tenant_id", tenantId);

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: "query_failed", message: error.message }, { status: 500 });
    }
    const events = data ?? [];
    return NextResponse.json({
      events,
      lastId: events.length > 0 ? events[events.length - 1].id : sinceId,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
