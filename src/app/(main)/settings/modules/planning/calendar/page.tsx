import { redirect } from "next/navigation";
import {
 TreePageHeader,
 TreePageMain,
 TreePageSection,
} from "@/components/layout/tree-page";
import PlanningTypesClient from "@/app/(main)/dashboard/settings/planning/PlanningTypesClient";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { getServerTranslator } from "@/i18n/server";
import { canEditPlanningTypeDefaultHours } from "@/lib/planning/planning-type-settings-permissions";
import PlanningCustomTypesClient from "./PlanningCustomTypesClient";

function isRecord(x: unknown): x is Record<string, unknown> {
 return !!x && typeof x === "object" && !Array.isArray(x);
}

export default async function PlanningCalendarSettingsPage() {
 const { supabase, tenantId } = await requireRequestAccessContext("/auth");
 if (!tenantId) redirect("/setup");

 const [{ t }, canDefaults, sysRes, tsetRes, customRes] = await Promise.all([
 getServerTranslator(tenantId),
 canEditPlanningTypeDefaultHours(supabase),
 supabase
 .from("system_planning_types")
 .select("id, code, label_default, allows_project, sort_order_default")
 .eq("is_active_system", true)
 .order("sort_order_default", { ascending: true }),
 supabase
 .from("tenant_planning_type_settings")
 .select("system_type_id,is_enabled,is_favorite,label_override,sort_order_override,color_hex,default_hours")
 .eq("tenant_id", tenantId),
 supabase
 .from("tenant_custom_planning_types")
 .select("id, code, label, default_hours")
 .eq("tenant_id", tenantId)
 .eq("is_enabled", true)
 .order("sort_order", { ascending: true }),
 ]);

 const toStr = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
 const toBool = (v: unknown) => (typeof v === "boolean" ? v : null);
 const toNum = (v: unknown): number | null => {
 if (v == null) return null;
 const n = typeof v === "number" ? v : Number(v);
 return Number.isFinite(n) ? n : null;
 };

 const settingsById = new Map<string, Record<string, unknown>>();
 for (const raw of tsetRes.data ?? []) {
 if (!isRecord(raw)) continue;
 const id = toStr(raw.system_type_id);
 if (!id) continue;
 settingsById.set(id, raw);
 }

 const sysRows = (sysRes.data ?? []) as Array<{
 id: string;
 code: string;
 label_default: string;
 allows_project: boolean;
 sort_order_default: number;
 }>;

 const planningRows = sysRows.map((s) => {
 const st = settingsById.get(s.id);
 return {
 id: s.id,
 code: s.code,
 label_default: s.label_default,
 allows_project: s.allows_project,
 sort_order_default: s.sort_order_default,
 is_enabled: st ? (toBool(st.is_enabled) ?? true) : true,
 is_favorite: st ? (toBool(st.is_favorite) ?? false) : false,
 label_override: st && st.label_override != null ? toStr(st.label_override) : null,
 sort_order_override: st ? toNum(st.sort_order_override) : null,
 color_hex: st && st.color_hex != null ? toStr(st.color_hex) : null,
 default_hours: st ? toNum(st.default_hours) : null,
 };
 });

 const customRows = ((customRes.data ?? []) as Array<{ id: string; code: string | null; label: string; default_hours: number | null }>).map(
 (r) => ({
 id: r.id,
 code: r.code,
 label: r.label,
 default_hours: r.default_hours != null && Number.isFinite(Number(r.default_hours)) ? Number(r.default_hours) : null,
 })
 );

 return (
 <TreePageMain>
 <TreePageHeader title={t("settings.planningCalendar")} />
 <TreePageSection>
 <p className="mb-4 text-sm text-[var(--shell-text-secondary)]">{t("settings.planningTypes.intro")}</p>
 <PlanningTypesClient rows={planningRows} canEditDefaultHours={canDefaults} />
 <PlanningCustomTypesClient rows={customRows} canEdit={canDefaults} />
 </TreePageSection>
 </TreePageMain>
 );
}
