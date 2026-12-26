/**
 * On-Demand-Daten für ein einzelnes Dashboard-Widget.
 *
 * Sicherheit:
 *   - Nur authentifizierte Nutzer mit gültigem Mandanten.
 *   - Die Metrik wird gegen den kuratierten Katalog geprüft; das Permission-Gate
 *     der Metrik muss erfüllt sein (z. B. finance.read+ für Finanz-Metriken).
 *   - Daten sind read-only; RLS greift zusätzlich über den Supabase-Client.
 */

import { NextRequest, NextResponse } from "next/server";
import { getServerTranslator } from "@/i18n/server";
import { getRequestAccessContext } from "@/lib/server/request-context";
import { getMetricById, isMetricAllowed } from "@/lib/dashboard/metric-catalog";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const ctx = await getRequestAccessContext();
  if (!ctx) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { supabase, tenantId } = ctx;
  if (!tenantId) {
    return NextResponse.json({ error: "no-tenant" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }

  const metricId = (body as { metricId?: unknown })?.metricId;
  if (typeof metricId !== "string" || !metricId) {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }

  const metric = getMetricById(metricId);
  if (!metric) {
    return NextResponse.json({ error: "unknown-metric" }, { status: 404 });
  }

  if (!(await isMetricAllowed(supabase, metric))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { t } = await getServerTranslator(tenantId);
  try {
    const data = await metric.load({ supabase, tenantId, t });
    return NextResponse.json({ data });
  } catch {
    return NextResponse.json({ error: "load-failed" }, { status: 500 });
  }
}
