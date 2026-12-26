"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { hasPermission } from "@/lib/permissions/requirePermission";
import { PORTFOLIO_TIMELINE_PATH } from "./portfolio-timeline-url";
import { validatePlanDateRange } from "@/lib/projects/plan-date-range";

export type UpdatePlanDatesResult = { ok: true } | { ok: false; error: string };

export async function updateProjectPlanDates(input: {
  id: string;
  start: string;
  end: string;
}): Promise<UpdatePlanDatesResult> {
  const supabase = await createClient();

  // Berechtigung zuerst prüfen (kein Redirect wie requirePermission — das Drag
  // im Client baut auf { ok: false } auf, um den Balken zurückzurollen).
  if (!(await hasPermission(supabase, "projects.manage"))) {
    return { ok: false, error: "FORBIDDEN" };
  }

  const invalid = validatePlanDateRange(input.start, input.end);
  if (invalid) return { ok: false, error: invalid };

  // .select("id") + Prüfung auf ein Ergebnis: RLS blockiert das Update bei
  // fremdem Mandanten oder unbekannter ID still (kein `error`, aber 0 Zeilen).
  // Ohne diese Prüfung würde die Action fälschlich { ok: true } melden.
  const { data, error } = await supabase
    .from("projects")
    .update({
      start_date: input.start,
      end_date: input.end,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.id)
    .select("id");

  if (error) {
    console.error("updateProjectPlanDates", error);
    return { ok: false, error: "UPDATE_FAILED" };
  }
  if (!data || data.length === 0) {
    return { ok: false, error: "NOT_FOUND" };
  }

  revalidatePath(PORTFOLIO_TIMELINE_PATH);
  revalidatePath(`/dashboard/projects/${input.id}`);
  return { ok: true };
}
