"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import { validateMilestoneInput } from "@/lib/projects/project-milestone-input";
import { Routes } from "@/lib/routes";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";

export type CreateProjectMilestoneResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

export async function createProjectMilestone(input: {
  projectId: string;
  title: string;
  dueDate: string;
  workLineIds?: string[];
}): Promise<CreateProjectMilestoneResult> {
  const supabase = await createClient();
  if (!(await hasAnyPermission(supabase, ["projects.write", "projects.manage"]))) {
    return { ok: false, error: "FORBIDDEN" };
  }

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "NO_TENANT" };

  const invalid = validateMilestoneInput(input.title, input.dueDate);
  if (invalid) return { ok: false, error: invalid };

  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", input.projectId)
    .maybeSingle();
  if (!project) return { ok: false, error: "NOT_FOUND" };

  const title = input.title.trim();
  const { data, error } = await supabase
    .from("project_milestones")
    .insert({
      tenant_id: tenantId,
      project_id: input.projectId,
      title,
      due_date: input.dueDate,
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("createProjectMilestone", error);
    return { ok: false, error: "CREATE_FAILED" };
  }

  revalidatePath(Routes.projects.project(input.projectId));

  const workLineIds = (input.workLineIds ?? []).filter((id) => id.trim() !== "");
  if (workLineIds.length > 0) {
    const { error: assignError } = await supabase
      .from("project_work_lines")
      .update({ milestone_id: String(data.id) })
      .eq("project_id", input.projectId)
      .is("milestone_id", null)
      .in("id", workLineIds);
    if (assignError) {
      console.error("createProjectMilestone assign work lines", assignError);
    }
  }

  return { ok: true, id: String(data.id) };
}
