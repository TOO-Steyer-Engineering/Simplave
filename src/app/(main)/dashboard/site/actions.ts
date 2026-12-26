"use server";

import { revalidatePath } from "next/cache";

import { createSiteLogEntry } from "@/app/(main)/dashboard/projects/[projectId]/site-log/actions";
import { createTaskFromDialog } from "@/app/(main)/dashboard/tasks/_actions/tenant-tasks";
import { createClient } from "@/lib/database/server";
import { Routes } from "@/lib/routes";
import { clampPin, type PlanPin } from "@/lib/site-field/site-plan-rooms";
import {
  SITE_QUICK_CATEGORIES,
  siteQuickTaskTitle,
  type SiteQuickCategory,
} from "@/lib/site-field/site-quick-capture";

export type SiteQuickEntryInput = {
  category: SiteQuickCategory;
  text: string;
  /** Aus dem Eintrag eine Aufgabe am Projekt machen (statt der alten Maßnahme). */
  task?: { title: string; dueDate?: string | null; assigneeUserId?: string | null } | null;
  /** Aus dem Plan: Raum (Abschnitt) und Stelle, an der erfasst wurde. */
  planSectionId?: string | null;
  planPin?: PlanPin | null;
};

export type SiteQuickEntryResult =
  | { ok: true; entryId: string; taskId: string | null; taskError: string | null }
  | { ok: false; error: string };

/**
 * Schnellerfassung auf der Baustelle: Tagebuch-Eintrag jetzt, auf Wunsch eine Aufgabe dazu.
 * Fotos lädt der Browser danach über die Upload-Route des Tagebuchs hoch.
 */
export async function createSiteQuickEntry(
  projectId: string,
  input: SiteQuickEntryInput,
): Promise<SiteQuickEntryResult> {
  const text = input.text.trim();
  const category = SITE_QUICK_CATEGORIES.includes(input.category) ? input.category : "event";
  const planSectionId = input.planSectionId || null;
  const planPin = planSectionId && input.planPin ? clampPin(input.planPin) : null;
  let entryId: string | undefined;
  try {
    entryId = await createSiteLogEntry(projectId, {
      category,
      events: text || undefined,
      plan_section_id: planSectionId,
      plan_pin: planPin,
    });
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "entry_failed" };
  }
  if (!entryId) return { ok: false, error: "entry_failed" };

  let taskId: string | null = null;
  let taskError: string | null = null;
  if (input.task) {
    const supabase = await createClient();
    const { data: project } = await supabase
      .from("projects")
      .select("code, name")
      .eq("id", projectId)
      .maybeSingle();
    const label = project
      ? `${project.code ? `${project.code} – ` : ""}${project.name ?? ""}`.trim()
      : null;
    const result = await createTaskFromDialog({
      title: input.task.title.trim() || siteQuickTaskTitle(text, "—"),
      description: text || null,
      dueDate: input.task.dueDate || null,
      assigneeUserId: input.task.assigneeUserId || null,
      linkedEntityType: "project",
      linkedEntityId: projectId,
      linkedEntityLabel: label,
    });
    if (result.ok && "task" in result) {
      taskId = result.task.id;
      if (planSectionId) {
        await supabase
          .from("tenant_tasks")
          .update({ plan_section_id: planSectionId, plan_pin: planPin })
          .eq("id", taskId);
      }
    } else taskError = "error" in result ? String(result.error) : "task_failed";
  }

  revalidatePath(Routes.site);
  return { ok: true, entryId, taskId, taskError };
}
