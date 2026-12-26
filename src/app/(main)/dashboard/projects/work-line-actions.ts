"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission, hasPermission } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";

export type ImportProjectWorkLinesResult =
  | { ok: true; inserted: number }
  | { ok: false; error: string };

export async function importProjectOfferWorkLines(projectId: string): Promise<ImportProjectWorkLinesResult> {
  const supabase = await createClient();
  if (!(await hasAnyPermission(supabase, ["projects.write", "projects.manage"]))) {
    return { ok: false, error: "FORBIDDEN" };
  }
  const { data, error } = await supabase.rpc("projects_import_offer_work_lines", {
    p_project_id: projectId,
  });
  if (error) {
    console.error("importProjectOfferWorkLines", error);
    return { ok: false, error: "IMPORT_FAILED" };
  }
  revalidatePath(Routes.projects.project(projectId));
  return { ok: true, inserted: Number(data ?? 0) };
}

export type SetProjectWorkLineVisibleResult = { ok: true } | { ok: false; error: string };

export async function setProjectWorkLineVisible(input: {
  projectId: string;
  workLineId: string;
  isVisibleToCrew: boolean;
}): Promise<SetProjectWorkLineVisibleResult> {
  const supabase = await createClient();
  if (!(await hasPermission(supabase, "projects.manage"))) {
    return { ok: false, error: "FORBIDDEN" };
  }
  const { error } = await supabase
    .from("project_work_lines")
    .update({ is_visible_to_crew: input.isVisibleToCrew })
    .eq("id", input.workLineId)
    .eq("project_id", input.projectId);
  if (error) {
    console.error("setProjectWorkLineVisible", error);
    return { ok: false, error: "UPDATE_FAILED" };
  }
  revalidatePath(Routes.projects.project(input.projectId));
  return { ok: true };
}
