"use server";

import { setCompletionState } from "@/lib/plus/completion";
import { revalidatePath } from "next/cache";

/**
 * P3.1-04: Generic mark section complete with evidence.
 * Evidence should be non-sensitive: { saved, fields_present, updated_at }.
 */
export async function markPlusSectionComplete(
  formData: FormData,
  revalidatePaths: string[] = []
) {
  const addonId = formData.get("addonId") as string;
  const sectionId = formData.get("sectionId") as string;
  const evidenceJson = formData.get("evidence") as string | null;
  if (addonId && sectionId) {
    const evidence = evidenceJson ? (JSON.parse(evidenceJson) as Record<string, unknown>) : { manual_override: true };
    await setCompletionState(addonId, sectionId, true, evidence);
    for (const p of revalidatePaths) revalidatePath(p);
  }
}
