import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * ERP-Benachrichtigung aus Automationen: legt für alle Admin-Benutzer des
 * Mandanten einen Eintrag in der Glocke (hr_core_notifications) an. Baustein
 * "Benachrichtigung" im Easy-Modus bzw. Operation notifyAdmins im
 * Simplave-Action-Node.
 */
export async function POST(req: Request) {
  const denied = await requireAutomationApiToken(req);
  if (denied) return denied;

  let body: { tenantId?: string; title?: string; body?: string; link?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const tenantId = body.tenantId?.trim();
  const title = body.title?.trim();
  if (!tenantId || !title) {
    return NextResponse.json({ error: "tenant_and_title_required" }, { status: 400 });
  }

  try {
    const supabase = await createServiceRoleClient();

    // Admin-Benutzer des Mandanten ermitteln (Rollen admin/owner):
    // 1) Benutzer des Mandanten über profiles, 2) deren Rollen filtern.
    const { data: profileRows, error: profilesError } = await supabase
      .from("profiles")
      .select("id")
      .eq("tenant_id", tenantId);
    if (profilesError) {
      return NextResponse.json(
        { error: "query_failed", message: profilesError.message },
        { status: 500 },
      );
    }
    const tenantUserIds = (profileRows ?? []).map((r) => r.id as string);
    if (tenantUserIds.length === 0) {
      return NextResponse.json({ ok: true, notified: 0 });
    }

    const { data: roleRows, error: rolesError } = await supabase
      .from("user_roles")
      .select("user_id, roles(name)")
      .in("user_id", tenantUserIds);
    if (rolesError) {
      return NextResponse.json(
        { error: "query_failed", message: rolesError.message },
        { status: 500 },
      );
    }
    type RoleRow = { user_id: string; roles: { name: string }[] | { name: string } | null };
    const adminUserIds = Array.from(
      new Set(
        ((roleRows ?? []) as unknown as RoleRow[])
          .filter((r) => {
            const roles = Array.isArray(r.roles) ? r.roles : r.roles ? [r.roles] : [];
            return roles.some((role) => ["admin", "owner"].includes(role.name?.toLowerCase?.() ?? ""));
          })
          .map((r) => r.user_id),
      ),
    );
    if (adminUserIds.length === 0) {
      return NextResponse.json({ ok: true, notified: 0 });
    }

    const { error: insertError } = await supabase.from("hr_core_notifications").insert(
      adminUserIds.map((userId) => ({
        tenant_id: tenantId,
        user_id: userId,
        category: "INFO",
        title: title.slice(0, 200),
        body: body.body?.slice(0, 1000) || null,
        link: body.link?.slice(0, 500) || null,
        source_type: "AUTOMATION",
      })),
    );
    if (insertError) {
      return NextResponse.json(
        { error: "insert_failed", message: insertError.message },
        { status: 500 },
      );
    }
    return NextResponse.json({ ok: true, notified: adminUserIds.length });
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
