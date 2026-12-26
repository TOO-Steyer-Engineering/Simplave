import { NextRequest, NextResponse } from "next/server";

import { createServiceRoleClient } from "@/lib/database/server";
import { mailServiceBearerOk } from "@/lib/mail/mail-service-token";
import { createInAppNotifications, type InAppNotificationCategory } from "@/lib/notifications/create-in-app-notifications";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const CATEGORIES: InAppNotificationCategory[] = ["INFO", "WARNING", "ACTION"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Body = {
  tenantId?: unknown;
  userIds?: unknown;
  category?: unknown;
  title?: unknown;
  body?: unknown;
  link?: unknown;
  sourceType?: unknown;
  sourceId?: unknown;
};

/**
 * Benachrichtigung (Glocke und Push) aus dem Mail-Dienst, z. B. „Mail nicht gesendet“.
 * Nur mit dem Dienst-Token; Empfänger müssen Mitglieder des Mandanten sein.
 */
export async function POST(request: NextRequest) {
  if (!(await mailServiceBearerOk(request.headers.get("authorization")))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as Body | null;
  const tenantId = typeof body?.tenantId === "string" && UUID.test(body.tenantId) ? body.tenantId : null;
  const userIds = Array.isArray(body?.userIds) ? body.userIds.filter((id): id is string => typeof id === "string" && UUID.test(id)) : [];
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const sourceType = typeof body?.sourceType === "string" && /^[A-Z_]{3,64}$/.test(body.sourceType) ? body.sourceType : null;
  if (!tenantId || userIds.length === 0 || !title || !sourceType) {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }
  const category = CATEGORIES.includes(body?.category as InAppNotificationCategory) ? (body?.category as InAppNotificationCategory) : "INFO";
  const link = typeof body?.link === "string" && body.link.startsWith("/") && !body.link.startsWith("//") ? body.link : null;
  const sourceId = typeof body?.sourceId === "string" && UUID.test(body.sourceId) ? body.sourceId : null;

  const supabase = await createServiceRoleClient();
  const { data: members } = await supabase
    .from("user_roles")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .in("user_id", userIds);
  const allowed = [...new Set(((members ?? []) as { user_id: string }[]).map((m) => m.user_id))];
  if (allowed.length === 0) return NextResponse.json({ notified: 0 });

  const notified = await createInAppNotifications(supabase, {
    tenantId,
    userIds: allowed,
    category,
    title,
    body: typeof body?.body === "string" ? body.body : null,
    link,
    sourceType,
    sourceId,
  });
  return NextResponse.json({ notified });
}
