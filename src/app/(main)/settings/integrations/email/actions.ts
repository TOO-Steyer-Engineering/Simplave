"use server";

import { setCompletionState } from "@/lib/plus/completion";
import { revalidatePath } from "next/cache";

export async function markSectionComplete(formData: FormData) {
  const addonId = formData.get("addonId") as string;
  const sectionId = formData.get("sectionId") as string;
  const evidenceJson = formData.get("evidence") as string | null;
  if (addonId && sectionId) {
    const evidence = evidenceJson
      ? (JSON.parse(evidenceJson) as Record<string, unknown>)
      : { manual_override: true, saved: true, updated_at: new Date().toISOString() };
    await setCompletionState(addonId, sectionId, true, evidence);
    revalidatePath("/settings/integrations/email");
    revalidatePath("/settings/setup-wizard");
    revalidatePath("/settings/plus");
  }
}
