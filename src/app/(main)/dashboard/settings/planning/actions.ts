"use server";
type JsonValue =
 | string
 | number
 | boolean
 | null
 | { [key: string]: JsonValue }
 | JsonValue[];
import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { parseDefaultHoursInput } from "@/lib/planning/planning-hours-resolution";
import { assertCanEditPlanningTypeDefaultHours } from "@/lib/planning/planning-type-settings-permissions";

/**
 * WICHTIG: `profiles` ist per RLS auf den ganzen Mandanten sichtbar, nicht nur auf die eigene Zeile.
 * Ohne `.eq("id", user.id)` liefert die Abfrage bei mehreren Profilen pro Mandant N Zeilen und
 * `.maybeSingle()` wirft PGRST116 ("Results contain N rows").
 */
async function getProfileTenantId(supabase: SupabaseClient): Promise<string> {
 const {
 data: { user },
 } = await supabase.auth.getUser();
 if (!user) throw new Error("Not authenticated.");
 const { data: profile, error } = await supabase
 .from("profiles")
 .select("tenant_id")
 .eq("id", user.id)
 .maybeSingle();
 if (error) throw error;
 if (!profile?.tenant_id) throw new Error("No tenant in profile.");
 return String(profile.tenant_id);
}

export type UpdatePlanningTypeSettingsArgs = {
 systemTypeId: string;
 isEnabled?: boolean;
 isFavorite?: boolean;
 labelOverride?: string | null;
 sortOrderOverride?: number | null;
 colorHex?: string | null;
 defaultHours?: number | null;
};
function normalizeHex(input: string | null | undefined): string | null {
 const s = String(input ?? "").trim();
 if (!s) return null;
 const v = s.startsWith("#") ? s : `#${s}`;
 if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toUpperCase();
 return null;
}
export async function updatePlanningTypeSettings(args: UpdatePlanningTypeSettingsArgs) {
 const supabase = await createClient();
 const tenantId = await getProfileTenantId(supabase);
 const payload: Record<string, JsonValue> = {
 tenant_id: tenantId,
 system_type_id: args.systemTypeId,
 };
 if (typeof args.isEnabled === "boolean") payload.is_enabled = args.isEnabled;
 if (typeof args.isFavorite === "boolean") payload.is_favorite = args.isFavorite;
 if ("labelOverride" in args) payload.label_override = args.labelOverride ?? null;
 if ("sortOrderOverride" in args) payload.sort_order_override = args.sortOrderOverride ?? null;
 if ("colorHex" in args) payload.color_hex = normalizeHex(args.colorHex);
 if ("defaultHours" in args) {
 await assertCanEditPlanningTypeDefaultHours(supabase);
 const v = args.defaultHours;
 payload.default_hours = v === null || v === undefined ? null : parseDefaultHoursInput(v);
 }
 const { error } = await supabase
 .from("tenant_planning_type_settings")
 .upsert(payload, { onConflict: "tenant_id,system_type_id" });
 if (error) throw error;
 revalidatePath("/settings/modules/planning/calendar");
 revalidatePath("/dashboard/planning/calendar");
}

export async function updateTenantCustomPlanningTypeDefaultHours(args: {
 customTypeId: string;
 defaultHours: number | null;
}) {
 const supabase = await createClient();
 await assertCanEditPlanningTypeDefaultHours(supabase);
 const tenantId = await getProfileTenantId(supabase);
 const parsed = args.defaultHours === null || args.defaultHours === undefined ? null : parseDefaultHoursInput(args.defaultHours);
 const { error } = await supabase
 .from("tenant_custom_planning_types")
 .update({ default_hours: parsed })
 .eq("id", args.customTypeId)
 .eq("tenant_id", tenantId);
 if (error) throw error;
 revalidatePath("/settings/modules/planning/calendar");
 revalidatePath("/dashboard/planning/calendar");
}
